import { MIN_CLIP_SEC, TIMELINE_SNAP_SEC } from "@/lib/constants";
import type { SoundDTO, TimelineClip } from "@/types/soundscape";

export function createClipId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `clip-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function roundSec(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function snapToGrid(value: number, gridSec = TIMELINE_SNAP_SEC): number {
  if (gridSec <= 0) return roundSec(value);
  return roundSec(Math.round(value / gridSec) * gridSec);
}

export function clamp(value: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(max, Math.max(min, value));
}

export function clipEndSec(clip: TimelineClip): number {
  return clip.startSec + clip.durationSec;
}

/**
 * Normalizes an offset inside looped content: wraps modulo content length so the
 * clip always points at a valid position in the source audio.
 */
export function normalizeClipOffset(
  offsetSec: number,
  loop: boolean,
  contentDurationSec?: number,
): number {
  const safe = Math.max(0, offsetSec);
  if (!loop || !contentDurationSec || contentDurationSec <= 0) {
    return roundSec(safe);
  }
  return roundSec(safe % contentDurationSec);
}

export interface CreateClipOptions {
  sound: SoundDTO;
  startSec: number;
  durationSec: number;
  timelineDurationSec: number;
  loop?: boolean;
  volume?: number;
}

export function createClipFromSound({
  sound,
  startSec,
  durationSec,
  timelineDurationSec,
  loop = true,
  volume,
}: CreateClipOptions): TimelineClip {
  const safeStart = clamp(snapToGrid(startSec), 0, timelineDurationSec - MIN_CLIP_SEC);
  const maxDuration = Math.max(MIN_CLIP_SEC, timelineDurationSec - safeStart);
  const safeDuration = clamp(roundSec(durationSec), MIN_CLIP_SEC, maxDuration);
  return {
    id: createClipId(),
    soundId: sound.id,
    startSec: safeStart,
    durationSec: safeDuration,
    offsetSec: 0,
    volume: volume ?? sound.defaultVolume ?? 50,
    muted: false,
    loop,
  };
}

export function moveClip(
  clip: TimelineClip,
  newStartSec: number,
  timelineDurationSec: number,
): TimelineClip {
  const maxStart = Math.max(0, timelineDurationSec - clip.durationSec);
  const startSec = clamp(snapToGrid(newStartSec), 0, maxStart);
  if (startSec === clip.startSec) return clip;
  return { ...clip, startSec };
}

export function trimClipStart(
  clip: TimelineClip,
  newStartSec: number,
  timelineDurationSec: number,
  contentDurationSec?: number,
): TimelineClip {
  const endSec = clipEndSec(clip);
  const minStart = Math.max(0, clip.startSec - clip.offsetSec);
  const maxStart = endSec - MIN_CLIP_SEC;
  const startSec = clamp(snapToGrid(newStartSec), minStart, maxStart);
  const delta = startSec - clip.startSec;
  if (delta === 0) return clip;

  let offsetSec = Math.max(0, clip.offsetSec + delta);
  if (clip.loop && contentDurationSec && contentDurationSec > 0) {
    offsetSec = normalizeClipOffset(offsetSec, true, contentDurationSec);
  }
  return {
    ...clip,
    startSec,
    durationSec: roundSec(endSec - startSec),
    offsetSec: roundSec(offsetSec),
  };
}

export function trimClipEnd(
  clip: TimelineClip,
  newEndSec: number,
  timelineDurationSec: number,
  contentDurationSec?: number,
): TimelineClip {
  const minEnd = clip.startSec + MIN_CLIP_SEC;
  let maxEnd = timelineDurationSec;
  if (!clip.loop && contentDurationSec && contentDurationSec > 0) {
    maxEnd = Math.min(maxEnd, clip.startSec + Math.max(MIN_CLIP_SEC, contentDurationSec - clip.offsetSec));
  }
  const endSec = clamp(snapToGrid(newEndSec), minEnd, maxEnd);
  const durationSec = roundSec(endSec - clip.startSec);
  if (durationSec === clip.durationSec) return clip;
  return { ...clip, durationSec };
}

/**
 * Non-destructive cut: splits a clip at an absolute timeline position into two clips.
 * Returns null when the cut point is outside the clip or would create an invalid clip.
 */
export function splitClip(
  clip: TimelineClip,
  atSec: number,
  contentDurationSec?: number,
): [TimelineClip, TimelineClip] | null {
  const local = roundSec(atSec - clip.startSec);
  if (local < MIN_CLIP_SEC || clip.durationSec - local < MIN_CLIP_SEC) {
    return null;
  }

  const left: TimelineClip = {
    ...clip,
    durationSec: local,
  };

  let rightOffset = clip.offsetSec + local;
  if (clip.loop && contentDurationSec && contentDurationSec > 0) {
    rightOffset = normalizeClipOffset(rightOffset, true, contentDurationSec);
  }

  const right: TimelineClip = {
    ...clip,
    id: createClipId(),
    startSec: roundSec(clip.startSec + local),
    durationSec: roundSec(clip.durationSec - local),
    offsetSec: roundSec(rightOffset),
  };

  return [left, right];
}

export function duplicateClip(
  clip: TimelineClip,
  timelineDurationSec: number,
): TimelineClip {
  const startSec = clamp(
    roundSec(clipEndSec(clip)),
    0,
    Math.max(0, timelineDurationSec - MIN_CLIP_SEC),
  );
  const maxDuration = Math.max(MIN_CLIP_SEC, timelineDurationSec - startSec);
  return {
    ...clip,
    id: createClipId(),
    startSec,
    durationSec: Math.min(clip.durationSec, maxDuration),
  };
}

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatSeconds(seconds: number): string {
  const safe = Math.max(0, seconds);
  const rounded = Math.round(safe * 10) / 10;
  return `${rounded.toFixed(Number.isInteger(rounded) ? 0 : 1)}s`;
}
