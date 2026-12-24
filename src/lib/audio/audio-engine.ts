"use client";

import {
  DEFAULT_CROSSFADE_SEC,
  GAIN_SMOOTH_TIME_CONSTANT,
  LIMITER_SETTINGS,
} from "@/lib/constants";
import { clamp, normalizeClipOffset } from "@/lib/timeline";
import type {
  SoundDTO,
  TimelineClip,
  TrackLoadStatus,
} from "@/types/soundscape";
import { findTrimBounds, type TrimBounds } from "./trim-silence";

export interface CachedAudioAsset {
  buffer: AudioBuffer;
  trim: TrimBounds;
}

interface ActiveSourceRef {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

export interface ClipPlaybackSpec extends TimelineClip {
  sound: SoundDTO;
}

interface ClipNodeState {
  spec: ClipPlaybackSpec;
  gainNode: GainNode;
  running: boolean;
  activeSources: Set<ActiveSourceRef>;
  timers: Set<ReturnType<typeof setTimeout>>;
  generation: number;
}

type StatusListener = (
  soundId: string,
  status: TrackLoadStatus,
  errorMessage?: string,
) => void;

const EQUAL_POWER_STEPS = 64;
const FADE_IN_CURVE = new Float32Array(EQUAL_POWER_STEPS);
const FADE_OUT_CURVE = new Float32Array(EQUAL_POWER_STEPS);
for (let i = 0; i < EQUAL_POWER_STEPS; i++) {
  const t = i / (EQUAL_POWER_STEPS - 1);
  FADE_IN_CURVE[i] = Math.sin(t * Math.PI * 0.5);
  FADE_OUT_CURVE[i] = Math.cos(t * Math.PI * 0.5);
}

const PLAY_LEAD_SEC = 0.06;
const MIN_SEGMENT_SEC = 0.05;

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;

  private masterVolume = 80; // 0..100
  private isPlaying = false;

  private clipNodes = new Map<string, ClipNodeState>();
  private assetCache = new Map<string, CachedAudioAsset>();
  private inFlight = new Map<string, Promise<CachedAudioAsset>>();
  private onStatusChange: StatusListener;

  // Transport anchors: timeline position = anchorTimelineSec + (ctx.currentTime - anchorCtxTime)
  private anchorCtxTime = 0;
  private anchorTimelineSec = 0;
  private pausedPlayheadSec = 0;

  constructor(onStatusChange: StatusListener) {
    this.onStatusChange = onStatusChange;
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isPlaying ? this.masterVolume / 100 : 0;

      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.value = LIMITER_SETTINGS.threshold;
      this.limiter.knee.value = LIMITER_SETTINGS.knee;
      this.limiter.ratio.value = LIMITER_SETTINGS.ratio;
      this.limiter.attack.value = LIMITER_SETTINGS.attack;
      this.limiter.release.value = LIMITER_SETTINGS.release;

      this.masterGain.connect(this.limiter);
      this.limiter.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  public getCachedAsset(soundId: string): CachedAudioAsset | undefined {
    return this.assetCache.get(soundId);
  }

  public getPlayheadSec(): number {
    if (!this.isPlaying || !this.ctx) return this.pausedPlayheadSec;
    const elapsed = this.ctx.currentTime - this.anchorCtxTime;
    return this.anchorTimelineSec + Math.max(0, elapsed);
  }

  public async loadAsset(sound: SoundDTO): Promise<CachedAudioAsset> {
    const cached = this.assetCache.get(sound.id);
    if (cached) return cached;

    const pending = this.inFlight.get(sound.id);
    if (pending) return pending;

    this.onStatusChange(sound.id, "loading");

    const promise = (async () => {
      try {
        const ctx = this.ensureContext();
        const res = await fetch(sound.blobUrl, { cache: "force-cache" });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} saat memuat audio`);
        }
        const raw = await res.arrayBuffer();
        const buffer = await ctx.decodeAudioData(raw);
        const trim = findTrimBounds(buffer);
        const asset: CachedAudioAsset = { buffer, trim };
        this.assetCache.set(sound.id, asset);
        this.onStatusChange(sound.id, "ready");
        return asset;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Gagal memuat berkas audio";
        this.onStatusChange(sound.id, "error", message);
        throw err;
      } finally {
        this.inFlight.delete(sound.id);
      }
    })();

    this.inFlight.set(sound.id, promise);
    return promise;
  }

  public setMasterVolume(volumePercent: number) {
    this.masterVolume = clamp(Math.round(volumePercent), 0, 100);
    if (!this.ctx || !this.masterGain) return;
    const target = this.isPlaying ? this.masterVolume / 100 : 0;
    this.masterGain.gain.setTargetAtTime(
      target,
      this.ctx.currentTime,
      GAIN_SMOOTH_TIME_CONSTANT,
    );
  }

  /**
   * Reconciles engine clip nodes with the timeline clips. Any structural change
   * while playing reschedules sources from the current playhead position.
   */
  public syncClips(clips: TimelineClip[], soundById: Map<string, SoundDTO>) {
    const specs: ClipPlaybackSpec[] = [];
    for (const clip of clips) {
      const sound = soundById.get(clip.soundId);
      if (sound) specs.push({ ...clip, sound });
    }

    const ids = new Set(specs.map((s) => s.id));

    for (const [clipId, node] of this.clipNodes) {
      if (!ids.has(clipId)) {
        this.stopClipSources(node);
        node.gainNode.disconnect();
        this.clipNodes.delete(clipId);
      }
    }

    for (const spec of specs) {
      const node = this.ensureClipNode(spec);
      node.spec = spec;
      if (this.ctx) {
        const target = spec.muted ? 0 : spec.volume / 100;
        node.gainNode.gain.setTargetAtTime(
          target,
          this.ctx.currentTime,
          GAIN_SMOOTH_TIME_CONSTANT,
        );
      }
    }

    if (this.isPlaying) {
      this.rescheduleAll();
    }
  }

  public setClipVolume(clipId: string, volumePercent: number) {
    const node = this.clipNodes.get(clipId);
    if (!node) return;
    const clamped = clamp(Math.round(volumePercent), 0, 100);
    node.spec = { ...node.spec, volume: clamped };
    if (!this.ctx) return;
    const target = node.spec.muted ? 0 : clamped / 100;
    node.gainNode.gain.setTargetAtTime(
      target,
      this.ctx.currentTime,
      GAIN_SMOOTH_TIME_CONSTANT,
    );
  }

  public setClipMuted(clipId: string, muted: boolean) {
    const node = this.clipNodes.get(clipId);
    if (!node) return;
    node.spec = { ...node.spec, muted };
    if (!this.ctx) return;
    const target = muted ? 0 : node.spec.volume / 100;
    node.gainNode.gain.setTargetAtTime(
      target,
      this.ctx.currentTime,
      GAIN_SMOOTH_TIME_CONSTANT,
    );
  }



  public async playFrom(playheadSec: number): Promise<boolean> {
    const ctx = this.ensureContext();
    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {
        // Browser blocked autoplay without user gesture
      }
    }

    if (ctx.state !== "running") {
      this.isPlaying = false;
      return false;
    }

    this.isPlaying = true;
    this.pausedPlayheadSec = Math.max(0, playheadSec);
    this.anchorTimelineSec = this.pausedPlayheadSec;
    this.anchorCtxTime = ctx.currentTime + PLAY_LEAD_SEC;

    this.masterGain!.gain.setTargetAtTime(
      this.masterVolume / 100,
      ctx.currentTime,
      GAIN_SMOOTH_TIME_CONSTANT,
    );

    this.scheduleAllFromPlayhead();
    return true;
  }

  public seek(sec: number) {
    const target = Math.max(0, sec);
    this.pausedPlayheadSec = target;
    if (this.isPlaying && this.ctx) {
      this.anchorTimelineSec = target;
      this.anchorCtxTime = this.ctx.currentTime + PLAY_LEAD_SEC;
      this.rescheduleAll();
    }
  }

  public pauseAll() {
    this.pausedPlayheadSec = this.getPlayheadSec();
    this.isPlaying = false;

    for (const node of this.clipNodes.values()) {
      this.stopClipSources(node);
    }

    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    this.masterGain.gain.setTargetAtTime(
      0,
      ctx.currentTime,
      GAIN_SMOOTH_TIME_CONSTANT,
    );

    setTimeout(() => {
      if (!this.isPlaying && this.ctx && this.ctx.state === "running") {
        void this.ctx.suspend();
      }
    }, 180);
  }

  public resetAll() {
    this.isPlaying = false;
    this.pausedPlayheadSec = 0;
    for (const node of this.clipNodes.values()) {
      this.stopClipSources(node);
      node.gainNode.disconnect();
    }
    this.clipNodes.clear();
  }

  public async retryLoad(sound: SoundDTO) {
    this.assetCache.delete(sound.id);
    this.inFlight.delete(sound.id);

    if (!this.isPlaying) {
      try {
        await this.loadAsset(sound);
      } catch {
        // Status listener already reported the failure
      }
      return;
    }

    for (const node of this.clipNodes.values()) {
      if (node.spec.sound.id !== sound.id) continue;
      this.stopClipSources(node);
      if (!node.spec.muted && node.spec.volume > 0) {
        void this.startClip(node);
      }
    }
  }

  public dispose() {
    for (const node of this.clipNodes.values()) {
      this.stopClipSources(node);
      node.gainNode.disconnect();
    }
    this.clipNodes.clear();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.masterGain = null;
    this.limiter = null;
  }

  private ensureClipNode(spec: ClipPlaybackSpec): ClipNodeState {
    const existing = this.clipNodes.get(spec.id);
    if (existing) return existing;

    const ctx = this.ensureContext();
    const gainNode = ctx.createGain();
    gainNode.gain.value = spec.muted ? 0 : spec.volume / 100;
    gainNode.connect(this.masterGain!);

    const node: ClipNodeState = {
      spec,
      gainNode,
      running: false,
      activeSources: new Set(),
      timers: new Set(),
      generation: 0,
    };
    this.clipNodes.set(spec.id, node);
    return node;
  }

  private rescheduleAll() {
    for (const node of this.clipNodes.values()) {
      this.stopClipSources(node);
    }
    this.scheduleAllFromPlayhead();
  }

  private scheduleAllFromPlayhead() {
    for (const node of this.clipNodes.values()) {
      if (node.spec.muted || node.spec.volume <= 0) continue;
      void this.startClip(node);
    }
  }

  private async startClip(node: ClipNodeState) {
    this.stopClipSources(node);
    const gen = node.generation;
    const sound = node.spec.sound;

    if (!this.assetCache.has(sound.id)) {
      try {
        await this.loadAsset(sound);
      } catch {
        return;
      }
    }

    if (!this.isPlaying || node.generation !== gen) return;
    if (!this.clipNodes.has(node.spec.id)) return;

    const asset = this.assetCache.get(sound.id);
    const ctx = this.ctx;
    if (!asset || !ctx) return;

    const spec = node.spec;
    const clipStart = spec.startSec;
    const clipEnd = clipStart + spec.durationSec;
    const current = this.getPlayheadSec();

    if (clipEnd <= current + 0.02) return;

    const skipSec = Math.max(0, current - clipStart);
    const remainingSec = clipEnd - Math.max(clipStart, current);
    if (remainingSec <= MIN_SEGMENT_SEC) return;

    const startCtx =
      clipStart > current
        ? this.anchorCtxTime + (clipStart - this.anchorTimelineSec)
        : ctx.currentTime + 0.02;

    node.running = true;

    if (!spec.loop) {
      this.scheduleOnce(node, asset, gen, startCtx, skipSec, remainingSec);
      return;
    }

    if (spec.sound.loopMode === "interval") {
      this.scheduleIntervalClip(node, asset, gen, startCtx, remainingSec);
      return;
    }

    this.scheduleContinuousLoop(node, asset, gen, startCtx, skipSec, remainingSec);
  }

  private registerSource(
    node: ClipNodeState,
    source: AudioBufferSourceNode,
    gain: GainNode,
  ) {
    const ref: ActiveSourceRef = { source, gain };
    node.activeSources.add(ref);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      node.activeSources.delete(ref);
    };
  }


  private scheduleOnce(
    node: ClipNodeState,
    asset: CachedAudioAsset,
    generation: number,
    startCtx: number,
    skipSec: number,
    remainingSec: number,
  ) {
    const ctx = this.ctx;
    if (!ctx) return;
    const spec = node.spec;
    const { buffer, trim } = asset;

    const contentOffset = clamp(
      spec.offsetSec,
      0,
      Math.max(0, trim.durationSec - MIN_SEGMENT_SEC),
    );
    const contentStart = trim.offsetSec + contentOffset;
    const contentAvailable = trim.durationSec - contentOffset;
    const playLen = Math.min(
      remainingSec,
      Math.max(0, contentAvailable - skipSec),
      spec.durationSec - skipSec,
    );
    if (playLen <= MIN_SEGMENT_SEC) return;

    const startAt = Math.max(ctx.currentTime + 0.02, startCtx);
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const segGain = ctx.createGain();
    const fadeLen = Math.min(0.02, playLen * 0.2);
    segGain.gain.setValueAtTime(0, startAt);
    segGain.gain.linearRampToValueAtTime(1, startAt + fadeLen);
    segGain.gain.setValueAtTime(1, startAt + playLen - fadeLen);
    segGain.gain.linearRampToValueAtTime(0, startAt + playLen);

    source.connect(segGain);
    segGain.connect(node.gainNode);
    this.registerSource(node, source, segGain);

    source.start(startAt, contentStart + skipSec, playLen);
    source.stop(startAt + playLen + 0.05);

    if (node.generation !== generation) {
      this.stopClipSources(node);
    }
  }

  private scheduleContinuousLoop(
    node: ClipNodeState,
    asset: CachedAudioAsset,
    generation: number,
    startCtx: number,
    skipSec: number,
    remainingSec: number,
  ) {
    const ctx = this.ctx;
    if (!ctx) return;
    const spec = node.spec;
    const { buffer, trim } = asset;

    const contentOffset = clamp(
      spec.offsetSec,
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

    let nextStartCtx = startCtx;
    let contentPos =
      skipSec > 0 ? normalizeClipOffset(skipSec, true, contentDur) : 0;
    let remaining = remainingSec;
    let isFirst = true;

    const scheduleSegment = () => {
      if (!this.ctx || !this.isPlaying || node.generation !== generation) return;
      if (remaining <= 0.02) return;

      const now = this.ctx.currentTime;
      const startAt = Math.max(now + 0.02, nextStartCtx);
      const available = Math.max(0.01, contentDur - contentPos);
      const playLen = Math.min(available, remaining);
      if (playLen <= 0.02) return;

      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      const segGain = this.ctx.createGain();

      const needFadeIn = !isFirst || contentPos > 0;
      const fadeInLen = needFadeIn ? Math.min(crossfadeSec, playLen * 0.5) : 0;
      const fadeOutLen = Math.min(
        crossfadeSec,
        Math.max(0, playLen - fadeInLen - 0.01),
      );

      if (fadeInLen > 0.005) {
        segGain.gain.setValueAtTime(0, startAt);
        segGain.gain.setValueCurveAtTime(FADE_IN_CURVE, startAt, fadeInLen);
      } else {
        segGain.gain.setValueAtTime(1, startAt);
      }
      if (fadeOutLen > 0.005) {
        segGain.gain.setValueCurveAtTime(
          FADE_OUT_CURVE,
          startAt + playLen - fadeOutLen,
          fadeOutLen,
        );
      }

      source.connect(segGain);
      segGain.connect(node.gainNode);
      this.registerSource(node, source, segGain);

      source.start(startAt, contentStart + contentPos, playLen);
      source.stop(startAt + playLen + 0.05);

      remaining -= playLen;
      contentPos = 0;
      isFirst = false;

      if (remaining <= 0.02) return;

      // Overlap the next pass with the fade-out tail for a seamless crossfade.
      nextStartCtx = startAt + playLen - Math.min(crossfadeSec, playLen);
      const delayMs = Math.max(
        50,
        (nextStartCtx - this.ctx.currentTime - 0.5) * 1000,
      );
      const timer = setTimeout(() => {
        node.timers.delete(timer);
        scheduleSegment();
      }, delayMs);
      node.timers.add(timer);
    };

    scheduleSegment();
  }


  private scheduleIntervalClip(
    node: ClipNodeState,
    asset: CachedAudioAsset,
    generation: number,
    startCtx: number,
    remainingSec: number,
  ) {
    const ctx = this.ctx;
    if (!ctx) return;
    const spec = node.spec;
    const { buffer, trim } = asset;

    const minGap = Math.max(1, spec.sound.minGapSec || 10);
    const maxGap = Math.max(minGap, spec.sound.maxGapSec || minGap + 10);
    const deadlineCtx = startCtx + remainingSec;

    let cursorCtx = startCtx;

    const spawnNext = () => {
      if (!this.ctx || !this.isPlaying || node.generation !== generation) return;
      if (cursorCtx >= deadlineCtx - MIN_SEGMENT_SEC) return;

      const startAt = Math.max(this.ctx.currentTime + 0.02, cursorCtx);
      const playLen = Math.min(trim.durationSec, deadlineCtx - startAt);
      if (playLen <= MIN_SEGMENT_SEC) return;

      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      const segGain = this.ctx.createGain();
      segGain.gain.setValueAtTime(1, startAt);

      source.connect(segGain);
      segGain.connect(node.gainNode);
      this.registerSource(node, source, segGain);

      source.start(startAt, trim.offsetSec, playLen);
      source.stop(startAt + playLen + 0.05);

      const gap = minGap + Math.random() * (maxGap - minGap);
      cursorCtx = startAt + playLen + gap;
      if (cursorCtx >= deadlineCtx - MIN_SEGMENT_SEC) return;

      const delayMs = Math.max(
        250,
        (cursorCtx - this.ctx.currentTime - 0.05) * 1000,
      );
      const timer = setTimeout(() => {
        node.timers.delete(timer);
        spawnNext();
      }, delayMs);
      node.timers.add(timer);
    };

    spawnNext();
  }

  private stopClipSources(node: ClipNodeState) {
    node.running = false;
    node.generation++;
    for (const timer of node.timers) {
      clearTimeout(timer);
    }
    node.timers.clear();
    for (const ref of node.activeSources) {
      try {
        ref.source.onended = null;
        ref.source.stop();
      } catch {
        // Ignore already-stopped source nodes
      }
      ref.source.disconnect();
      ref.gain.disconnect();
    }
    node.activeSources.clear();
  }
}

