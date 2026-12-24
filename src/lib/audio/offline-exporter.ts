"use client";

import {
  DEFAULT_CROSSFADE_SEC,
  DEFAULT_SAMPLE_RATE,
  EXPORT_FADE_IN_SEC,
  EXPORT_FADE_OUT_SEC,
  LIMITER_SETTINGS,
} from "@/lib/constants";
import { clamp } from "@/lib/timeline";
import type { ExportStage, SoundDTO, TimelineClip } from "@/types/soundscape";
import type { AudioEngine, CachedAudioAsset } from "./audio-engine";
import { findTrimBounds } from "./trim-silence";

export interface ExportClipInput extends TimelineClip {
  sound: SoundDTO;
}

export interface ExportMixOptions {
  clips: ExportClipInput[];
  masterVolume: number; // 0..100
  durationSec: number;
  filename: string;
  audioEngine?: AudioEngine | null;
  signal?: AbortSignal;
  onProgress?: (stage: ExportStage, progress: number, detail: string) => void;
}

const EQUAL_POWER_STEPS = 64;
const FADE_IN_CURVE = new Float32Array(EQUAL_POWER_STEPS);
const FADE_OUT_CURVE = new Float32Array(EQUAL_POWER_STEPS);
for (let i = 0; i < EQUAL_POWER_STEPS; i++) {
  const t = i / (EQUAL_POWER_STEPS - 1);
  FADE_IN_CURVE[i] = Math.sin(t * Math.PI * 0.5);
  FADE_OUT_CURVE[i] = Math.cos(t * Math.PI * 0.5);
}

const MIN_SEGMENT_SEC = 0.05;

/**
 * Renders the timeline clips offline in the browser using OfflineAudioContext,
 * encodes it to a 16-bit stereo WAV file inside a Web Worker, and returns the Blob.
 */
export async function renderMixToWav({
  clips,
  masterVolume,
  durationSec,
  audioEngine,
  signal,
  onProgress,
}: ExportMixOptions): Promise<Blob> {
  const activeClips = clips.filter(
    (clip) => clip.volume > 0 && !clip.muted && clip.startSec < durationSec,
  );
  if (activeClips.length === 0) {
    throw new Error("Tidak ada clip aktif untuk diekspor.");
  }

  checkAbort(signal);
  onProgress?.("fetching", 10, `Menyiapkan ${activeClips.length} clip...`);

  const sampleRate = DEFAULT_SAMPLE_RATE;
  const totalFrames = Math.ceil(sampleRate * durationSec);
  const offlineCtx = new OfflineAudioContext(2, totalFrames, sampleRate);

  // Load or reuse decoded buffers (one buffer per unique sound)
  const uniqueSounds = new Map<string, SoundDTO>();
  for (const clip of activeClips) {
    uniqueSounds.set(clip.sound.id, clip.sound);
  }
  const soundList = Array.from(uniqueSounds.values());

  const loadedAssets = new Map<string, CachedAudioAsset>();
  let fetchedCount = 0;
  await Promise.all(
    soundList.map(async (sound) => {
      checkAbort(signal);
      const cached = audioEngine?.getCachedAsset(sound.id);
      if (cached) {
        loadedAssets.set(sound.id, cached);
      } else {
        const res = await fetch(sound.blobUrl, {
          signal,
          cache: "force-cache",
        });
        if (!res.ok) {
          throw new Error(`Gagal mengunduh "${sound.name}" (HTTP ${res.status}).`);
        }
        const raw = await res.arrayBuffer();
        const buffer = await offlineCtx.decodeAudioData(raw);
        loadedAssets.set(sound.id, { buffer, trim: findTrimBounds(buffer) });
      }
      fetchedCount++;
      const pct = 10 + Math.round((fetchedCount / soundList.length) * 30);
      onProgress?.(
        "fetching",
        pct,
        `Memuat suara (${fetchedCount}/${soundList.length})...`,
      );
    }),
  );

  checkAbort(signal);
  onProgress?.("rendering", 45, "Merender racikan suara di browser...");

  // Build master bus with soft limiter and gentle intro/outro fades
  const masterGain = offlineCtx.createGain();
  const targetMaster = Math.max(0, Math.min(1, masterVolume / 100));
  const fadeInEnd = Math.min(EXPORT_FADE_IN_SEC, durationSec * 0.1);
  const fadeOutStart = Math.max(fadeInEnd, durationSec - EXPORT_FADE_OUT_SEC);

  masterGain.gain.setValueAtTime(0, 0);
  masterGain.gain.linearRampToValueAtTime(targetMaster, fadeInEnd);
  masterGain.gain.setValueAtTime(targetMaster, fadeOutStart);
  masterGain.gain.linearRampToValueAtTime(0, durationSec);

  const limiter = offlineCtx.createDynamicsCompressor();
  limiter.threshold.value = LIMITER_SETTINGS.threshold;
  limiter.knee.value = LIMITER_SETTINGS.knee;
  limiter.ratio.value = LIMITER_SETTINGS.ratio;
  limiter.attack.value = LIMITER_SETTINGS.attack;
  limiter.release.value = LIMITER_SETTINGS.release;

  masterGain.connect(limiter);
  limiter.connect(offlineCtx.destination);

  for (const clip of activeClips) {
    const asset = loadedAssets.get(clip.sound.id);
    if (!asset) continue;

    const clipGain = offlineCtx.createGain();
    clipGain.gain.value = Math.max(0, Math.min(1, clip.volume / 100));
    clipGain.connect(masterGain);

    if (clip.loop) {
      scheduleOfflineLoopedClip(offlineCtx, clipGain, asset, clip, durationSec);
    } else {
      scheduleOfflineOnceClip(offlineCtx, clipGain, asset, clip, durationSec);
    }
  }

  const renderedBuffer = await offlineCtx.startRendering();
  checkAbort(signal);

  onProgress?.("encoding", 78, "Mengemas file audio (.wav)...");

  const wavBuffer = await encodeInWorker(renderedBuffer, signal);
  checkAbort(signal);

  onProgress?.("done", 100, "File WAV siap diunduh!");
  return new Blob([wavBuffer], { type: "audio/wav" });
}

function getClipRegion(clip: ExportClipInput, totalDurationSec: number) {
  const clipStart = Math.max(0, clip.startSec);
  const clipEnd = Math.min(totalDurationSec, clip.startSec + clip.durationSec);
  return { clipStart, clipEnd };
}

function scheduleOfflineOnceClip(
  ctx: OfflineAudioContext,
  destination: GainNode,
  asset: CachedAudioAsset,
  clip: ExportClipInput,
  totalDurationSec: number,
) {
  const { clipStart, clipEnd } = getClipRegion(clip, totalDurationSec);
  if (clipEnd <= clipStart) return;

  const { buffer, trim } = asset;
  const contentOffset = clamp(
    clip.offsetSec,
    0,
    Math.max(0, trim.durationSec - MIN_SEGMENT_SEC),
  );
  const contentStart = trim.offsetSec + contentOffset;
  const playLen = Math.min(
    clipEnd - clipStart,
    Math.max(0, trim.durationSec - contentOffset),
  );
  if (playLen <= MIN_SEGMENT_SEC) return;

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const segGain = ctx.createGain();
  const fadeLen = Math.min(0.02, playLen * 0.2);
  segGain.gain.setValueAtTime(0, clipStart);
  segGain.gain.linearRampToValueAtTime(1, clipStart + fadeLen);
  segGain.gain.setValueAtTime(1, clipStart + playLen - fadeLen);
  segGain.gain.linearRampToValueAtTime(0, clipStart + playLen);

  source.connect(segGain);
  segGain.connect(destination);
  source.start(clipStart, contentStart, playLen);
}

function scheduleOfflineLoopedClip(
  ctx: OfflineAudioContext,
  destination: GainNode,
  asset: CachedAudioAsset,
  clip: ExportClipInput,
  totalDurationSec: number,
) {
  const { clipStart, clipEnd } = getClipRegion(clip, totalDurationSec);
  if (clipEnd <= clipStart) return;

  if (clip.sound.loopMode === "interval") {
    scheduleOfflineIntervalClip(ctx, destination, asset, clip, clipStart, clipEnd);
    return;
  }

  const { buffer, trim } = asset;
  const contentOffset = clamp(
    clip.offsetSec,
    0,
    Math.max(0, trim.durationSec - MIN_SEGMENT_SEC),
  );
  const contentStart = trim.offsetSec + contentOffset;
  const contentDur = Math.max(
    MIN_SEGMENT_SEC,
    trim.offsetSec + trim.durationSec - contentStart,
  );
  const crossfadeSec = Math.min(
    DEFAULT_CROSSFADE_SEC,
    Math.max(0.08, contentDur * 0.25),
  );
  const hopSec = Math.max(0.2, contentDur - crossfadeSec);

  let cursor = clipStart;
  let isFirst = true;

  while (cursor < clipEnd - 0.01) {
    const available = clipEnd - cursor;
    const isFullPass = available >= contentDur - 0.001;
    const playLen = Math.min(contentDur, available);

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const segGain = ctx.createGain();
    const fadeInLen = isFirst ? 0 : Math.min(crossfadeSec, playLen * 0.5);
    const fadeOutLen = Math.min(
      crossfadeSec,
      Math.max(0, playLen - fadeInLen - 0.01),
    );

    if (fadeInLen > 0.005) {
      segGain.gain.setValueAtTime(0, cursor);
      segGain.gain.setValueCurveAtTime(FADE_IN_CURVE, cursor, fadeInLen);
    } else {
      segGain.gain.setValueAtTime(1, cursor);
    }
    if (fadeOutLen > 0.005) {
      segGain.gain.setValueCurveAtTime(
        FADE_OUT_CURVE,
        cursor + playLen - fadeOutLen,
        fadeOutLen,
      );
    }

    source.connect(segGain);
    segGain.connect(destination);
    source.start(cursor, contentStart, playLen);

    cursor += isFullPass ? hopSec : playLen;
    isFirst = false;
  }
}

function scheduleOfflineIntervalClip(
  ctx: OfflineAudioContext,
  destination: GainNode,
  asset: CachedAudioAsset,
  clip: ExportClipInput,
  clipStart: number,
  clipEnd: number,
) {
  const { buffer, trim } = asset;
  const minGap = Math.max(1, clip.sound.minGapSec || 10);
  const maxGap = Math.max(minGap, clip.sound.maxGapSec || minGap + 10);

  let cursor = clipStart;
  while (cursor < clipEnd - MIN_SEGMENT_SEC) {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(destination);

    const playLen = Math.min(trim.durationSec, clipEnd - cursor);
    source.start(cursor, trim.offsetSec, playLen);

    const gap = minGap + Math.random() * (maxGap - minGap);
    cursor += playLen + gap;
  }
}


function encodeInWorker(
  rendered: AudioBuffer,
  signal?: AbortSignal,
): Promise<ArrayBuffer> {
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const worker = new Worker(
      new URL("./export.worker.ts", import.meta.url),
      { type: "module" },
    );

    const cleanup = () => {
      worker.terminate();
      if (signal) {
        signal.removeEventListener("abort", onAbort);
      }
    };

    const onAbort = () => {
      cleanup();
      reject(new DOMException("Export dibatalkan.", "AbortError"));
    };

    if (signal) {
      signal.addEventListener("abort", onAbort, { once: true });
    }

    worker.onmessage = (
      event: MessageEvent<
        { ok: true; wavBuffer: ArrayBuffer } | { ok: false; error: string }
      >,
    ) => {
      cleanup();
      if (event.data.ok) {
        resolve(event.data.wavBuffer);
      } else {
        reject(new Error(event.data.error));
      }
    };

    worker.onerror = (err) => {
      cleanup();
      reject(new Error(err.message || "Terjadi kesalahan di Web Worker export."));
    };

    // Clone channel buffers so transferables are isolated cleanly
    const leftCopy = rendered.getChannelData(0).slice().buffer;
    const rightCopy =
      rendered.numberOfChannels > 1
        ? rendered.getChannelData(1).slice().buffer
        : rendered.getChannelData(0).slice().buffer;

    worker.postMessage(
      {
        type: "encode-wav",
        channels: [leftCopy, rightCopy],
        sampleRate: rendered.sampleRate,
      },
      [leftCopy, rightCopy],
    );
  });
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function checkAbort(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new DOMException("Export dibatalkan.", "AbortError");
  }
}

