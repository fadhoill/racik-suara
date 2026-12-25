"use client";

import {
  DEFAULT_SAMPLE_RATE,
  EXPORT_FADE_IN_SEC,
  EXPORT_FADE_OUT_SEC,
  LIMITER_SETTINGS,
  MP3_BITRATE_KBPS,
  getExportFormatOption,
} from "@/lib/constants";
import { clamp } from "@/lib/timeline";
import type {
  ExportFormat,
  ExportStage,
  SoundDTO,
  TimelineClip,
} from "@/types/soundscape";
import type { AudioEngine, CachedAudioAsset } from "./audio-engine";
import { findTrimBounds } from "./trim-silence";

export interface ExportClipInput extends TimelineClip {
  sound: SoundDTO;
}

export interface ExportMixOptions {
  clips: ExportClipInput[];
  masterVolume: number; // 0..100
  durationSec: number;
  format: ExportFormat;
  filename: string;
  audioEngine?: AudioEngine | null;
  signal?: AbortSignal;
  onProgress?: (stage: ExportStage, progress: number, detail: string) => void;
}

const MIN_SEGMENT_SEC = 0.05;

/**
 * Renders the timeline clips offline in the browser using OfflineAudioContext,
 * encodes the result to MP3 (lamejs) or 16-bit stereo WAV inside a Web Worker,
 * and returns the Blob.
 */
export async function renderMixToAudio({
  clips,
  masterVolume,
  durationSec,
  format,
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

    scheduleOfflineOnceClip(offlineCtx, clipGain, asset, clip, durationSec);
  }

  const renderedBuffer = await offlineCtx.startRendering();
  checkAbort(signal);

  const formatOption = getExportFormatOption(format);
  const ENCODE_START_PCT = 78;
  const ENCODE_END_PCT = 96;

  onProgress?.(
    "encoding",
    ENCODE_START_PCT,
    `Mengemas file audio (.${formatOption.extension})...`,
  );

  const encodedBuffer = await encodeInWorker(renderedBuffer, format, {
    signal,
    onEncodeProgress: (ratio) => {
      const pct =
        ENCODE_START_PCT +
        Math.round(ratio * (ENCODE_END_PCT - ENCODE_START_PCT));
      onProgress?.(
        "encoding",
        pct,
        `Mengemas file audio (.${formatOption.extension})... ${Math.round(ratio * 100)}%`,
      );
    },
  });
  checkAbort(signal);

  onProgress?.("done", 100, `File ${formatOption.label} siap diunduh!`);
  return new Blob([encodedBuffer], { type: formatOption.mimeType });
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

type WorkerResponse =
  | { type: "progress"; progress: number }
  | { type: "done"; ok: true; buffer: ArrayBuffer }
  | { type: "done"; ok: false; error: string };

interface EncodeInWorkerOptions {
  signal?: AbortSignal;
  onEncodeProgress?: (ratio: number) => void;
}

function encodeInWorker(
  rendered: AudioBuffer,
  format: ExportFormat,
  { signal, onEncodeProgress }: EncodeInWorkerOptions = {},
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

    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const data = event.data;
      if (data.type === "progress") {
        onEncodeProgress?.(data.progress);
        return;
      }
      cleanup();
      if (data.ok) {
        resolve(data.buffer);
      } else {
        reject(new Error(data.error));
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
        type: "encode",
        format,
        channels: [leftCopy, rightCopy],
        sampleRate: rendered.sampleRate,
        bitrateKbps: MP3_BITRATE_KBPS,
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

