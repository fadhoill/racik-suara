"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  AudioWaveform,
  Loader2,
  Plus,
  Layers,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { AudioEngine } from "@/lib/audio/audio-engine";
import type { ExportClipInput } from "@/lib/audio/offline-exporter";
import {
  DEFAULT_CLIP_DURATION_SEC,
  DEFAULT_MASTER_VOLUME,
  DEFAULT_TIMELINE_DURATION_SEC,
  DEFAULT_TIMELINE_PX_PER_SEC,
  EXPORT_DURATION_OPTIONS,
  MIN_CLIP_SEC,
} from "@/lib/constants";
import {
  clipEndSec,
  createClipId,
  createClipFromSound,
  duplicateClip,
  moveClip,
  roundSec,
  snapToGrid,
  splitClip,
  trimClipEnd,
  trimClipStart,
} from "@/lib/timeline";
import type {
  CatalogDTO,
  ExportFormat,
  PresetDTO,
  SoundDTO,
  SoundLoadInfo,
  TimelineClip,
  TrackLoadStatus,
} from "@/types/soundscape";
import { ClipInspector } from "./clip-inspector";
import { ExportDialog } from "./export-dialog";
import { MasterPlayerBar } from "./master-player-bar";
import { SoundPickerDrawer } from "./sound-picker-drawer";
import { TimelineEditor } from "./timeline-editor";

interface MixerEditorProps {
  catalog: CatalogDTO;
}

/**
 * Resolves the natural (original) duration of a sound by decoding the asset,
 * falling back to the default clip length when the audio cannot be loaded.
 */
async function resolveContentDurationSec(
  sound: SoundDTO,
  getEngine: () => AudioEngine | null,
): Promise<number> {
  const engine = getEngine();
  const cached = engine?.getCachedAsset(sound.id);
  if (cached) return cached.trim.durationSec;
  if (!engine) return DEFAULT_CLIP_DURATION_SEC;
  try {
    const asset = await engine.loadAsset(sound);
    return asset.trim.durationSec;
  } catch {
    return DEFAULT_CLIP_DURATION_SEC;
  }
}

async function buildPresetClips(
  catalog: CatalogDTO,
  preset: PresetDTO,
  getEngine: () => AudioEngine | null,
): Promise<{
  clips: TimelineClip[];
  requiredDurationSec: number;
  failedSounds: SoundDTO[];
}> {
  const soundById = new Map(catalog.sounds.map((s) => [s.id, s]));
  const entries: Array<{ sound: SoundDTO; volume: number }> = [];
  for (const entry of preset.sounds) {
    const sound = soundById.get(entry.soundId);
    if (sound) entries.push({ sound, volume: entry.volume });
  }

  const durations = await Promise.all(
    entries.map((entry) => resolveContentDurationSec(entry.sound, getEngine)),
  );

  const engine = getEngine();
  const failedSounds = entries
    .filter((entry) => engine && !engine.getCachedAsset(entry.sound.id))
    .map((entry) => entry.sound);

  let requiredDurationSec = 0;
  const clips: TimelineClip[] = entries.map((entry, index) => {
    const durationSec = Math.max(MIN_CLIP_SEC, roundSec(durations[index]));
    requiredDurationSec = Math.max(requiredDurationSec, durationSec);
    return {
      id: createClipId(),
      soundId: entry.sound.id,
      startSec: 0,
      durationSec,
      offsetSec: 0,
      volume: entry.volume,
      muted: false,
    };
  });

  return { clips, requiredDurationSec, failedSounds };
}

function findInitialPreset(
  catalog: CatalogDTO,
  presetSlug: string | null,
): PresetDTO | null {
  if (!presetSlug) return null;
  return catalog.presets.find((p) => p.slug === presetSlug) ?? null;
}

export function MixerEditor({ catalog }: MixerEditorProps) {
  const searchParams = useSearchParams();
  const initialPresetParam = searchParams.get("preset");

  const [initialPreset] = useState(() =>
    findInitialPreset(catalog, initialPresetParam),
  );
  const [clips, setClips] = useState<TimelineClip[]>([]);
  const [selectedClipIds, setSelectedClipIds] = useState<string[]>([]);
  const [activePresetSlug, setActivePresetSlug] = useState<string | null>(
    initialPreset?.slug ?? null,
  );
  const [timelineDurationSec, setTimelineDurationSec] = useState<number>(
    DEFAULT_TIMELINE_DURATION_SEC,
  );
  const [pxPerSec, setPxPerSec] = useState<number>(DEFAULT_TIMELINE_PX_PER_SEC);
  const [playheadSec, setPlayheadSec] = useState<number>(0);
  const [masterVolume, setMasterVolume] = useState<number>(
    DEFAULT_MASTER_VOLUME,
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [pickerOpen, setPickerOpen] = useState<boolean>(false);
  const [exportOpen, setExportOpen] = useState<boolean>(false);
  const [exportFormat, setExportFormat] = useState<ExportFormat>("mp3");
  const [soundStatus, setSoundStatus] = useState<
    Record<string, SoundLoadInfo>
  >({});
  const [presetLoading, setPresetLoading] = useState<{
    slug: string;
    name: string;
    soundIds: string[];
  } | null>(null);
  const [presetError, setPresetError] = useState<{
    preset: PresetDTO;
    soundIds: string[];
    message: string;
  } | null>(null);

  const engineRef = useRef<AudioEngine | null>(null);
  const didAutoApplyRef = useRef(false);
  const clipsRef = useRef<TimelineClip[]>([]);
  const timelineDurationRef = useRef<number>(DEFAULT_TIMELINE_DURATION_SEC);
  const presetLoadGenRef = useRef(0);

  const soundById = useMemo(
    () => new Map(catalog.sounds.map((s) => [s.id, s])),
    [catalog.sounds],
  );

  const categoryNameBySlug = useMemo(
    () => new Map(catalog.categories.map((c) => [c.slug, c.name])),
    [catalog.categories],
  );

  const handleStatusChange = useCallback(
    (soundId: string, status: TrackLoadStatus, errorMessage?: string) => {
      setSoundStatus((prev) => ({
        ...prev,
        [soundId]: { status, errorMessage },
      }));
    },
    [],
  );

  const applyClips = useCallback(
    (next: TimelineClip[]) => {
      clipsRef.current = next;
      setClips(next);
      engineRef.current?.syncClips(next, soundById);
    },
    [soundById],
  );

  const applyTimelineDuration = useCallback((nextDuration: number) => {
    if (nextDuration === timelineDurationRef.current) return;
    timelineDurationRef.current = nextDuration;
    setTimelineDurationSec(nextDuration);
  }, []);

  const applyPreset = useCallback(
    async (preset: PresetDTO) => {
      const generation = ++presetLoadGenRef.current;
      const soundIds: string[] = [];
      for (const entry of preset.sounds) {
        if (soundById.has(entry.soundId) && !soundIds.includes(entry.soundId)) {
          soundIds.push(entry.soundId);
        }
      }

      setActivePresetSlug(preset.slug);
      setSelectedClipIds([]);
      setPlayheadSec(0);
      setPresetError(null);
      setPresetLoading({ slug: preset.slug, name: preset.name, soundIds });

      const {
        clips: presetClips,
        requiredDurationSec,
        failedSounds,
      } = await buildPresetClips(catalog, preset, () => engineRef.current);
      if (generation !== presetLoadGenRef.current) return;

      applyTimelineDuration(
        Math.max(
          timelineDurationRef.current,
          DEFAULT_TIMELINE_DURATION_SEC,
          roundSec(requiredDurationSec),
        ),
      );
      applyClips(presetClips);

      if (failedSounds.length > 0) {
        setPresetLoading(null);
        setPresetError({
          preset,
          soundIds,
          message: `Gagal memuat ${failedSounds.length} dari ${soundIds.length} suara (${failedSounds
            .map((sound) => sound.name)
            .join(", ")}).`,
        });
        return;
      }

      setPresetLoading(null);
      const engine = engineRef.current;
      if (engine) {
        engine.seek(0);
        void engine.playFrom(0).then((started) => {
          if (started) setIsPlaying(true);
        });
      }
    },
    [catalog, soundById, applyClips, applyTimelineDuration],
  );

  // Keep the ref aligned with any direct clip state updates (volume, mute, ...)
  useEffect(() => {
    clipsRef.current = clips;
  }, [clips]);

  // Auto-dismiss preset error once every sound of the preset has loaded
  useEffect(() => {
    if (!presetError) return;
    const allReady =
      presetError.soundIds.length > 0 &&
      presetError.soundIds.every(
        (id) => soundStatus[id]?.status === "ready",
      );
    if (allReady) setPresetError(null);
  }, [presetError, soundStatus]);

  useEffect(() => {
    const engine = new AudioEngine(handleStatusChange);
    engine.setMasterVolume(DEFAULT_MASTER_VOLUME);
    engineRef.current = engine;

    // Seed engine with initial preset mix if user arrived via /mixer?preset=...
    if (!didAutoApplyRef.current && initialPreset) {
      didAutoApplyRef.current = true;
      void applyPreset(initialPreset);
    }

    return () => {
      presetLoadGenRef.current++;
      engine.dispose();
      engineRef.current = null;
    };
  }, [applyPreset, handleStatusChange, initialPreset]);

  const ensurePlaying = useCallback(
    (fromSec?: number) => {
      if (isPlaying) return;
      const engine = engineRef.current;
      if (!engine) return;
      const startAt =
        fromSec ??
        (playheadSec >= timelineDurationSec - 0.05 ? 0 : playheadSec);
      if (startAt !== playheadSec) {
        setPlayheadSec(startAt);
        engine.seek(startAt);
      }
      void engine.playFrom(startAt).then((started) => {
        if (started) setIsPlaying(true);
      });
    },
    [isPlaying, playheadSec, timelineDurationSec],
  );

  const getContentDurationSec = useCallback((soundId: string) => {
    return engineRef.current?.getCachedAsset(soundId)?.trim.durationSec;
  }, []);

  const handleAddSound = useCallback(
    async (sound: SoundDTO) => {
      const naturalDurationSec = await resolveContentDurationSec(
        sound,
        () => engineRef.current,
      );
      const durationSec = Math.max(MIN_CLIP_SEC, roundSec(naturalDurationSec));

      let startSec = playheadSec;
      if (startSec >= timelineDurationRef.current - MIN_CLIP_SEC) startSec = 0;
      const safeStart = snapToGrid(startSec);
      // Small padding so the timeline clamp never shaves the natural duration
      const neededEnd = roundSec(safeStart + durationSec + 0.001);
      const nextTimelineDuration = Math.max(
        timelineDurationRef.current,
        DEFAULT_TIMELINE_DURATION_SEC,
        neededEnd,
      );
      applyTimelineDuration(nextTimelineDuration);

      const clip = createClipFromSound({
        sound,
        startSec: safeStart,
        durationSec,
        timelineDurationSec: nextTimelineDuration,
        volume: sound.defaultVolume || 50,
      });
      setActivePresetSlug(null);
      applyClips([...clipsRef.current, clip]);
      setSelectedClipIds([clip.id]);
      ensurePlaying(clip.startSec);
    },
    [playheadSec, applyClips, applyTimelineDuration, ensurePlaying],
  );

  const handleDeleteClips = useCallback(
    (clipIds: string[]) => {
      const idSet = new Set(clipIds);
      setActivePresetSlug(null);
      setSelectedClipIds((prev) => prev.filter((id) => !idSet.has(id)));
      applyClips(clips.filter((c) => !idSet.has(c.id)));
    },
    [clips, applyClips],
  );

  const handleDeleteClip = useCallback(
    (clipId: string) => handleDeleteClips([clipId]),
    [handleDeleteClips],
  );

  const handleSplitClips = useCallback(
    (clipIds: string[], atSec: number) => {
      const idSet = new Set(clipIds);
      const next: TimelineClip[] = [];
      const newSelected: string[] = [];
      let changed = false;

      for (const target of clips) {
        if (!idSet.has(target.id)) {
          next.push(target);
          continue;
        }
        const parts = splitClip(target, atSec);
        if (!parts) {
          next.push(target);
          continue;
        }
        changed = true;
        next.push(parts[0], parts[1]);
        newSelected.push(parts[1].id);
      }

      if (!changed) return;
      setActivePresetSlug(null);
      applyClips(next);
      setSelectedClipIds(newSelected);
    },
    [clips, applyClips],
  );

  const handleSplitClip = useCallback(
    (clipId: string, atSec: number) => handleSplitClips([clipId], atSec),
    [handleSplitClips],
  );

  const handleMoveClip = useCallback(
    (clipId: string, startSec: number) => {
      const next = clips.map((c) =>
        c.id === clipId ? moveClip(c, startSec, timelineDurationSec) : c,
      );
      if (next.every((c, i) => c === clips[i])) return;
      setActivePresetSlug(null);
      applyClips(next);
    },
    [clips, timelineDurationSec, applyClips],
  );

  const handleTrimClip = useCallback(
    (clipId: string, edge: "start" | "end", sec: number) => {
      const target = clips.find((c) => c.id === clipId);
      if (!target) return;
      const contentDur = getContentDurationSec(target.soundId);
      const updated =
        edge === "start"
          ? trimClipStart(target, sec, timelineDurationSec)
          : trimClipEnd(target, sec, timelineDurationSec, contentDur);
      if (updated === target) return;
      setActivePresetSlug(null);
      applyClips(clips.map((c) => (c.id === clipId ? updated : c)));
    },
    [clips, timelineDurationSec, applyClips, getContentDurationSec],
  );

  const handleDuplicateClips = useCallback(
    (clipIds: string[]) => {
      const idSet = new Set(clipIds);
      const copies: TimelineClip[] = [];
      for (const c of clips) {
        if (idSet.has(c.id)) copies.push(duplicateClip(c, timelineDurationSec));
      }
      if (copies.length === 0) return;
      setActivePresetSlug(null);
      applyClips([...clips, ...copies]);
      setSelectedClipIds(copies.map((c) => c.id));
    },
    [clips, timelineDurationSec, applyClips],
  );

  const handleDuplicateClip = useCallback(
    (clipId: string) => handleDuplicateClips([clipId]),
    [handleDuplicateClips],
  );


  const handleClipVolumeChange = useCallback(
    (clipId: string, volume: number) => {
      const current = clips.find((c) => c.id === clipId);
      if (!current) return;
      setActivePresetSlug(null);
      setClips((prev) =>
        prev.map((c) =>
          c.id === clipId
            ? { ...c, volume, muted: volume > 0 ? false : c.muted }
            : c,
        ),
      );
      const engine = engineRef.current;
      engine?.setClipVolume(clipId, volume);
      if (volume > 0 && current.muted) {
        engine?.setClipMuted(clipId, false);
      }
      if (volume > 0 && !isPlaying) ensurePlaying();
    },
    [clips, isPlaying, ensurePlaying],
  );

  const handleToggleMute = useCallback(
    (clipId: string) => {
      const clip = clips.find((c) => c.id === clipId);
      if (!clip) return;
      const engine = engineRef.current;
      let nextMuted = !clip.muted;
      let nextVolume = clip.volume;

      if (clip.volume === 0) {
        const sound = soundById.get(clip.soundId);
        nextVolume = sound?.defaultVolume || 50;
        nextMuted = false;
      }

      setActivePresetSlug(null);
      setClips((prev) =>
        prev.map((c) =>
          c.id === clipId ? { ...c, muted: nextMuted, volume: nextVolume } : c,
        ),
      );
      engine?.setClipMuted(clipId, nextMuted);
      if (nextVolume !== clip.volume) engine?.setClipVolume(clipId, nextVolume);
      if (!nextMuted && !isPlaying) ensurePlaying();
    },
    [clips, soundById, isPlaying, ensurePlaying],
  );

  const handleSelectPreset = useCallback(
    (preset: PresetDTO) => applyPreset(preset),
    [applyPreset],
  );

  const handleResetAll = useCallback(() => {
    presetLoadGenRef.current++;
    setActivePresetSlug(null);
    setIsPlaying(false);
    setSelectedClipIds([]);
    setPlayheadSec(0);
    setPresetLoading(null);
    setPresetError(null);
    clipsRef.current = [];
    setClips([]);
    engineRef.current?.resetAll();
  }, []);

  const handleTimelineDurationChange = useCallback(
    (nextDuration: number) => {
      timelineDurationRef.current = nextDuration;
      setTimelineDurationSec(nextDuration);
      const clampedPlayhead = Math.min(playheadSec, nextDuration);
      setPlayheadSec(clampedPlayhead);

      const clampedClips = clips.map((c) => {
        const startSec = Math.min(
          c.startSec,
          Math.max(0, nextDuration - MIN_CLIP_SEC),
        );
        const durationSec = Math.min(
          c.durationSec,
          Math.max(MIN_CLIP_SEC, nextDuration - startSec),
        );
        return startSec === c.startSec && durationSec === c.durationSec
          ? c
          : { ...c, startSec, durationSec };
      });

      applyClips(clampedClips);
      engineRef.current?.seek(clampedPlayhead);
    },
    [clips, playheadSec, applyClips],
  );

  const handleSeek = useCallback(
    (sec: number) => {
      const clamped = Math.min(timelineDurationSec, Math.max(0, sec));
      setPlayheadSec(clamped);
      engineRef.current?.seek(clamped);
    },
    [timelineDurationSec],
  );

  const handleTogglePlayAll = useCallback(() => {
    if (presetLoading) return;
    const engine = engineRef.current;
    if (!engine) return;

    if (isPlaying) {
      engine.pauseAll();
      setPlayheadSec(engine.getPlayheadSec());
      setIsPlaying(false);
      return;
    }

    const startAt =
      playheadSec >= timelineDurationSec - 0.05 ? 0 : playheadSec;
    if (startAt !== playheadSec) setPlayheadSec(startAt);
    engine.seek(startAt);
    void engine.playFrom(startAt).then((started) => {
      if (started) setIsPlaying(true);
    });
  }, [isPlaying, playheadSec, timelineDurationSec, presetLoading]);

  const handleMasterVolumeChange = useCallback((volume: number) => {
    setMasterVolume(volume);
    engineRef.current?.setMasterVolume(volume);
  }, []);

  const handleSelectClip = useCallback((clipId: string, additive: boolean) => {
    setSelectedClipIds((prev) => {
      if (!additive) return [clipId];
      return prev.includes(clipId)
        ? prev.filter((id) => id !== clipId)
        : [...prev, clipId];
    });
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedClipIds([]);
  }, []);

  const handleRetrySound = useCallback((sound: SoundDTO) => {
    void engineRef.current?.retryLoad(sound);
  }, []);

  const getAudioEngine = useCallback(() => engineRef.current, []);


  // Animate playhead while transport is running; stop at timeline end
  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    const tick = () => {
      const engine = engineRef.current;
      if (!engine) return;
      const t = engine.getPlayheadSec();
      if (t >= timelineDurationSec) {
        engine.pauseAll();
        engine.seek(timelineDurationSec);
        setPlayheadSec(timelineDurationSec);
        setIsPlaying(false);
        return;
      }
      setPlayheadSec(t);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, timelineDurationSec]);

  // Keyboard shortcuts: Space, S (split), Delete, Ctrl+D (duplicate)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          target.isContentEditable
        ) {
          return;
        }
      }
      if (pickerOpen || exportOpen) return;

      if (e.code === "Space") {
        e.preventDefault();
        handleTogglePlayAll();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
        if (selectedClipIds.length === 0) return;
        e.preventDefault();
        handleDuplicateClips(selectedClipIds);
        return;
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedClipIds.length === 0) return;
        e.preventDefault();
        handleDeleteClips(selectedClipIds);
        return;
      }

      if (e.key.toLowerCase() === "s") {
        const targets =
          selectedClipIds.length > 0
            ? selectedClipIds
            : clips
                .filter(
                  (c) =>
                    playheadSec > c.startSec + MIN_CLIP_SEC &&
                    playheadSec < c.startSec + c.durationSec - MIN_CLIP_SEC,
                )
                .map((c) => c.id);
        if (targets.length === 0) return;
        e.preventDefault();
        handleSplitClips(targets, playheadSec);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    handleTogglePlayAll,
    handleDuplicateClips,
    handleDeleteClips,
    handleSplitClips,
    selectedClipIds,
    playheadSec,
    clips,
    pickerOpen,
    exportOpen,
  ]);

  const selectedClipIdSet = useMemo(
    () => new Set(selectedClipIds),
    [selectedClipIds],
  );

  const selectedClip = useMemo(
    () => clips.find((c) => selectedClipIdSet.has(c.id)) ?? null,
    [clips, selectedClipIdSet],
  );

  const selectedSound = selectedClip
    ? (soundById.get(selectedClip.soundId) ?? null)
    : null;

  const activePreset = useMemo(
    () => catalog.presets.find((p) => p.slug === activePresetSlug) ?? null,
    [catalog.presets, activePresetSlug],
  );

  const clipCountBySound = useMemo(() => {
    const map = new Map<string, number>();
    for (const clip of clips) {
      map.set(clip.soundId, (map.get(clip.soundId) ?? 0) + 1);
    }
    return map;
  }, [clips]);

  const { activeClipCount, exportClips, exportDurationSec } = useMemo(() => {
    const list: ExportClipInput[] = [];
    let maxEndSec = 0;
    for (const clip of clips) {
      const sound = soundById.get(clip.soundId);
      if (!sound) continue;
      if (clip.volume > 0 && !clip.muted) {
        list.push({ ...clip, sound });
        maxEndSec = Math.max(maxEndSec, clipEndSec(clip));
      }
    }
    return {
      activeClipCount: list.length,
      exportClips: list,
      exportDurationSec: roundSec(maxEndSec),
    };
  }, [clips, soundById]);

  const presetLoadProgress = useMemo(() => {
    if (!presetLoading) return null;
    const total = presetLoading.soundIds.length;
    let ready = 0;
    for (const id of presetLoading.soundIds) {
      if (soundStatus[id]?.status === "ready") ready++;
    }
    return { total, ready };
  }, [presetLoading, soundStatus]);


  return (
    <div className="flex min-h-screen flex-col">
      {/* Top Studio Bar */}
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-ink transition-colors hover:border-primary/40 hover:bg-[#faf5ea] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
              aria-label="Kembali ke beranda dan pustaka suara"
              title="Kembali ke beranda"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-secondary">
                <AudioWaveform
                  className="h-3.5 w-3.5 text-accent"
                  aria-hidden="true"
                />
                <span>Racik Bunyi · Timeline Multi-Track</span>
              </div>
              <h1 className="truncate font-serif text-lg font-semibold text-ink sm:text-xl">
                {activePreset?.name ?? "Racikan Kustom"}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleResetAll}
              disabled={clips.length === 0 && !activePresetSlug}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:border-primary/40 hover:bg-[#faf5ea] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Reset / Mulai dari Nol</span>
              <span className="sm:hidden">Reset</span>
            </button>

            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-surface shadow-[0_3px_10px_rgba(41,72,59,0.24)] transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tambah Clip</span>
            </button>
          </div>
        </div>

        {/* Transport bar — ikut sticky bersama header */}
        <div className="border-t border-border/70">
          <MasterPlayerBar
            isPlaying={isPlaying}
            masterVolume={masterVolume}
            activeCount={activeClipCount}
            activePresetName={activePreset?.name ?? null}
            playheadSec={playheadSec}
            timelineDurationSec={timelineDurationSec}
            isPresetLoading={presetLoading !== null}
            onTogglePlayAll={handleTogglePlayAll}
            onMasterVolumeChange={handleMasterVolumeChange}
            onOpenExport={(format) => {
              setExportFormat(format);
              setExportOpen(true);
            }}
          />
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 pt-6 pb-12 sm:px-6 sm:pb-16">
        {/* Compact quick preset switcher */}
        <section aria-label="Ganti preset cepat" className="space-y-2">
          <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
            <span className="inline-flex shrink-0 items-center gap-1.5 pr-1 text-[11px] font-medium text-secondary">
              <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Preset:
            </span>
            {catalog.presets.map((preset) => {
              const isSelected = activePresetSlug === preset.slug;
              const isThisLoading = presetLoading?.slug === preset.slug;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  disabled={presetLoading !== null}
                  aria-pressed={isSelected}
                  aria-busy={isThisLoading}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-70 ${
                    isSelected
                      ? "border-accent bg-accent/15 text-[#7d5126]"
                      : "border-border bg-surface/80 text-ink hover:border-secondary/60"
                  }`}
                >
                  {isThisLoading && (
                    <Loader2
                      className="h-3 w-3 shrink-0 animate-spin text-accent"
                      aria-hidden="true"
                    />
                  )}
                  {preset.name}
                </button>
              );
            })}
          </div>
        </section>

        {/* Status pemuatan preset */}
        {presetLoading && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2.5 rounded-2xl border border-accent/40 bg-accent/10 px-3.5 py-2.5 text-xs text-[#7d5126]"
          >
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
            <span className="font-medium">
              Memuat preset “{presetLoading.name}”...
            </span>
            <span className="tabular-nums text-secondary">
              ({presetLoadProgress?.ready ?? 0}/{presetLoadProgress?.total ?? 0}{" "}
              suara siap)
            </span>
          </div>
        )}

        {presetError && (
          <div
            role="alert"
            className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-[#c0562b]/40 bg-[#c0562b]/10 px-3.5 py-2.5 text-xs text-[#8a452b]"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="font-medium">
              Preset “{presetError.preset.name}” gagal dimuat. {presetError.message}
            </span>
            <button
              type="button"
              onClick={() => void handleSelectPreset(presetError.preset)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#c0562b]/40 bg-surface px-2.5 py-1 text-[11px] font-semibold text-[#8a452b] transition-colors hover:bg-[#c0562b]/10"
            >
              <RefreshCw className="h-2.5 w-2.5" aria-hidden="true" />
              Coba Lagi
            </button>
            <button
              type="button"
              onClick={() => setPresetError(null)}
              className="ml-auto cursor-pointer text-[11px] font-medium text-[#8a452b] underline underline-offset-2"
            >
              Tutup
            </button>
          </div>
        )}


        {/* Timeline */}
        <section aria-labelledby="timeline-heading" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <Layers className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <h2
                id="timeline-heading"
                className="font-serif text-lg font-medium text-ink sm:text-xl"
              >
                Timeline Clip ({clips.length})
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {clips.length > 0 && (
                <span className="text-xs text-secondary">
                  {activeClipCount} terdengar · {clips.length - activeClipCount}{" "}
                  senyap
                </span>
              )}
              <div
                className="flex flex-wrap items-center gap-1"
                role="group"
                aria-label="Durasi timeline"
              >
                <span className="pr-1 text-[11px] text-secondary">Durasi:</span>
                {EXPORT_DURATION_OPTIONS.map((option) => {
                  const isSelected = option.seconds === timelineDurationSec;
                  return (
                    <button
                      key={option.seconds}
                      type="button"
                      onClick={() =>
                        handleTimelineDurationChange(option.seconds)
                      }
                      aria-pressed={isSelected}
                      className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
                        isSelected
                          ? "border-primary bg-primary text-surface"
                          : "border-border bg-surface/80 text-ink hover:border-secondary/60"
                      }`}
                    >
                      {option.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {clips.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-4 rounded-3xl border border-dashed border-border bg-surface/75 px-6 py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-background text-primary">
                <Layers className="h-7 w-7" aria-hidden="true" />
              </div>
              <div className="max-w-md space-y-1.5">
                <h3 className="font-serif text-xl font-semibold text-ink">
                  Timeline Masih Kosong
                </h3>
                <p className="text-sm leading-relaxed text-muted-ink">
                  Tambahkan suara ke timeline, atur posisi dan durasinya, potong
                  di beberapa bagian, atau pilih salah satu preset cepat di
                  atas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-surface shadow-[0_4px_14px_rgba(41,72,59,0.24)] transition-colors hover:bg-primary-hover"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Tambah Clip Pertama</span>
              </button>
            </div>
          ) : (
            <TimelineEditor
              clips={clips}
              soundById={soundById}
              soundStatus={soundStatus}
              durationSec={timelineDurationSec}
              playheadSec={playheadSec}
              isPlaying={isPlaying}
              selectedClipIds={selectedClipIdSet}
              pxPerSec={pxPerSec}
              onPxPerSecChange={setPxPerSec}
              onSeek={handleSeek}
              onSelectClip={handleSelectClip}
              onClearSelection={handleClearSelection}
              onMoveClip={handleMoveClip}
              onTrimClip={handleTrimClip}
              onSplitClip={handleSplitClip}
              onDeleteClip={handleDeleteClip}
              onDuplicateClip={handleDuplicateClip}
              onRetrySound={handleRetrySound}
            />
          )}
        </section>

        {/* Inspector clip terpilih */}
        <section aria-label="Pengaturan clip">
          <ClipInspector
            clip={selectedClip}
            sound={selectedSound}
            categoryName={
              selectedSound
                ? (categoryNameBySlug.get(selectedSound.categorySlug) ?? "Suara")
                : "Suara"
            }
            playheadSec={playheadSec}
            onVolumeChange={handleClipVolumeChange}
            onToggleMute={handleToggleMute}
            onSplitAtPlayhead={handleSplitClip}
            onDuplicate={handleDuplicateClip}
            onDelete={handleDeleteClip}
          />
        </section>
      </main>

      <SoundPickerDrawer
        open={pickerOpen}
        categories={catalog.categories}
        sounds={catalog.sounds}
        clipCountBySound={clipCountBySound}
        totalClipCount={clips.length}
        onAddSound={handleAddSound}
        onClose={() => setPickerOpen(false)}
      />

      <ExportDialog
        open={exportOpen}
        mixName={activePreset?.name ?? "kustom"}
        activeClips={exportClips}
        masterVolume={masterVolume}
        durationSec={exportDurationSec}
        initialFormat={exportFormat}
        getAudioEngine={getAudioEngine}
        onClose={() => setExportOpen(false)}
      />
    </div>
  );
}

