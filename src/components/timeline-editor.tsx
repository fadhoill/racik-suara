"use client";

import { useEffect, useMemo, useRef } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import {
  AlertCircle,
  Copy,
  Loader2,
  RefreshCw,
  Scissors,
  Trash2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  TIMELINE_LANE_HEADER_WIDTH,
  TIMELINE_ZOOM_LEVELS,
} from "@/lib/constants";
import { getSoundIcon } from "@/lib/icon-map";
import { formatTimecode } from "@/lib/timeline";
import type {
  SoundDTO,
  SoundLoadInfo,
  TimelineClip as TimelineClipModel,
} from "@/types/soundscape";
import { TimelineClip } from "./timeline-clip";

interface TimelineEditorProps {
  clips: TimelineClipModel[];
  soundById: Map<string, SoundDTO>;
  soundStatus: Record<string, SoundLoadInfo>;
  durationSec: number;
  playheadSec: number;
  isPlaying: boolean;
  selectedClipIds: Set<string>;
  pxPerSec: number;
  onPxPerSecChange: (pxPerSec: number) => void;
  onSeek: (sec: number) => void;
  onSelectClip: (clipId: string, additive: boolean) => void;
  onClearSelection: () => void;
  onMoveClip: (clipId: string, startSec: number) => void;
  onTrimClip: (clipId: string, edge: "start" | "end", sec: number) => void;
  onSplitClip: (clipId: string, atSec: number) => void;
  onDeleteClip: (clipId: string) => void;
  onDuplicateClip: (clipId: string) => void;
  onRetrySound: (sound: SoundDTO) => void;
}

const LANE_HEIGHT = 60;

export function TimelineEditor({
  clips,
  soundById,
  soundStatus,
  durationSec,
  playheadSec,
  isPlaying,
  selectedClipIds,
  pxPerSec,
  onPxPerSecChange,
  onSeek,
  onSelectClip,
  onClearSelection,
  onMoveClip,
  onTrimClip,
  onSplitClip,
  onDeleteClip,
  onDuplicateClip,
  onRetrySound,
}: TimelineEditorProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const trackWidth = Math.max(durationSec * pxPerSec, 320);

  const zoomIndex = Math.max(
    0,
    TIMELINE_ZOOM_LEVELS.findIndex((level) => level >= pxPerSec),
  );
  const canZoomOut = pxPerSec > TIMELINE_ZOOM_LEVELS[0];
  const canZoomIn =
    pxPerSec < TIMELINE_ZOOM_LEVELS[TIMELINE_ZOOM_LEVELS.length - 1];

  const handleZoom = (direction: -1 | 1) => {
    const nextIndex = Math.min(
      TIMELINE_ZOOM_LEVELS.length - 1,
      Math.max(0, zoomIndex + direction),
    );
    onPxPerSecChange(TIMELINE_ZOOM_LEVELS[nextIndex]);
  };

  const ticks = useMemo(() => {
    const stepSec = pxPerSec >= 16 ? 1 : 2;
    const items: number[] = [];
    for (let sec = 0; sec <= durationSec; sec += stepSec) {
      items.push(sec);
    }
    return items;
  }, [durationSec, pxPerSec]);

  // Group clip per soundId; urutan lane mengikuti kemunculan pertama soundId
  const lanes = useMemo(() => {
    const grouped = new Map<string, TimelineClipModel[]>();
    for (const clip of clips) {
      const existing = grouped.get(clip.soundId);
      if (existing) {
        existing.push(clip);
      } else {
        grouped.set(clip.soundId, [clip]);
      }
    }
    const items: Array<{
      soundId: string;
      sound: SoundDTO;
      laneClips: TimelineClipModel[];
    }> = [];
    for (const [soundId, laneClips] of grouped) {
      const sound = soundById.get(soundId);
      if (!sound) continue;
      items.push({ soundId, sound, laneClips });
    }
    return items;
  }, [clips, soundById]);

  // Keep playhead visible while playing
  useEffect(() => {
    if (!isPlaying) return;
    const container = scrollRef.current;
    if (!container) return;
    const x = TIMELINE_LANE_HEADER_WIDTH + playheadSec * pxPerSec;
    const viewLeft = container.scrollLeft;
    const viewRight = viewLeft + container.clientWidth;
    if (x > viewRight - 80) {
      container.scrollLeft = x - container.clientWidth * 0.4;
    } else if (x < viewLeft + TIMELINE_LANE_HEADER_WIDTH) {
      container.scrollLeft = Math.max(0, x - TIMELINE_LANE_HEADER_WIDTH);
    }
  }, [isPlaying, playheadSec, pxPerSec]);

  const seekFromPointer = (e: ReactPointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sec = (e.clientX - rect.left) / pxPerSec;
    onSeek(Math.min(durationSec, Math.max(0, sec)));
  };

  return (
    <div className="isolate overflow-hidden rounded-2xl border border-border bg-surface/85">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-3 py-2 sm:px-4">
        <div className="flex items-center gap-2 text-[11px] text-secondary">
          <span className="font-semibold text-ink">Timeline</span>
          <span className="hidden sm:inline">
            Klik ruler untuk pindah posisi · drag clip untuk geser · tarik tepi
            clip untuk trim
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleZoom(-1)}
            disabled={!canZoomOut}
            aria-label="Perkecil timeline"
            title="Perkecil timeline"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-border bg-background text-ink transition-colors hover:border-primary/40 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <span className="w-12 text-center text-[11px] font-medium tabular-nums text-secondary">
            {pxPerSec}px/s
          </span>
          <button
            type="button"
            onClick={() => handleZoom(1)}
            disabled={!canZoomIn}
            aria-label="Perbesar timeline"
            title="Perbesar timeline"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-border bg-background text-ink transition-colors hover:border-primary/40 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div ref={scrollRef} className="overflow-x-auto">
        <div
          className="[--lane-header-w:128px] sm:[--lane-header-w:176px]"
          style={{ width: `calc(var(--lane-header-w) + ${trackWidth}px)` }}
        >
          {/* Ruler */}
          <div className="flex border-b border-border bg-background/60">
            <div
              className="sticky left-0 z-30 flex h-8 w-(--lane-header-w) shrink-0 items-center border-r border-border bg-background/95 px-2.5 text-[10px] font-semibold tracking-wider text-secondary uppercase sm:px-3"
            >
              Waktu
            </div>
            <div
              role="slider"
              tabIndex={0}
              aria-label="Posisi playhead"
              aria-valuemin={0}
              aria-valuemax={durationSec}
              aria-valuenow={Math.round(playheadSec * 10) / 10}
              onPointerDown={seekFromPointer}
              onKeyDown={(e) => {
                if (e.key === "ArrowLeft") onSeek(Math.max(0, playheadSec - 1));
                if (e.key === "ArrowRight") {
                  onSeek(Math.min(durationSec, playheadSec + 1));
                }
              }}
              className="relative cursor-pointer select-none"
              style={{ width: trackWidth, height: 32 }}
            >
              {ticks.map((sec) => (
                <div
                  key={sec}
                  className="absolute top-0 bottom-0"
                  style={{ left: sec * pxPerSec }}
                >
                  <span
                    className={`absolute bottom-0 w-px ${
                      sec % 5 === 0 ? "h-3 bg-secondary/70" : "h-1.5 bg-border"
                    }`}
                  />
                  {sec % 5 === 0 && (
                    <span className="absolute top-1 left-1 text-[10px] font-medium tabular-nums text-secondary">
                      {formatTimecode(sec)}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>


          {/* Lanes: satu lane per soundId (1 track = 1 jenis suara) */}
          <div className="relative">
            {lanes.map(({ soundId, sound, laneClips }, index) => {
              const status = soundStatus[sound.id];
              const isLoading = status?.status === "loading";
              const isError = status?.status === "error";
              const Icon = getSoundIcon(sound.icon);

              const selectedLaneClips = laneClips.filter((c) =>
                selectedClipIds.has(c.id),
              );
              const playheadClip = laneClips.find(
                (c) =>
                  playheadSec >= c.startSec &&
                  playheadSec <= c.startSec + c.durationSec,
              );
              const selectedAtPlayhead = selectedLaneClips.find(
                (c) =>
                  playheadSec >= c.startSec &&
                  playheadSec <= c.startSec + c.durationSec,
              );
              const activeClip =
                selectedAtPlayhead ??
                selectedLaneClips[0] ??
                playheadClip ??
                laneClips[0];
              const isLaneAudible = laneClips.some(
                (c) => c.volume > 0 && !c.muted,
              );

              return (
                <div
                  key={soundId}
                  className="flex border-b border-border/60 last:border-b-0"
                  style={{ height: LANE_HEIGHT }}
                >
                  {/* Lane header (sticky saat scroll horizontal) */}
                  <div className="sticky left-0 z-40 flex w-(--lane-header-w) shrink-0 flex-col justify-center gap-1 border-r border-border bg-surface/95 px-2 sm:px-2.5">
                    <div className="flex min-w-0 items-center gap-1 sm:gap-1.5">
                      <span className="w-3.5 shrink-0 text-[9px] font-semibold tabular-nums text-secondary sm:w-4 sm:text-[10px]">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      {isLoading ? (
                        <Loader2
                          className="h-3.5 w-3.5 shrink-0 animate-spin text-accent"
                          aria-hidden="true"
                        />
                      ) : (
                        <Icon
                          className={`h-3.5 w-3.5 shrink-0 ${
                            isLaneAudible ? "text-primary" : "text-secondary"
                          }`}
                          aria-hidden="true"
                        />
                      )}
                      <span className="truncate text-[10px] font-semibold text-ink sm:text-[11px]">
                        {sound.name}
                      </span>
                    </div>

                    {isError ? (
                      <button
                        type="button"
                        onClick={() => onRetrySound(sound)}
                        title={status?.errorMessage ?? "Gagal memuat audio"}
                        className="inline-flex w-fit cursor-pointer items-center gap-1 text-[10px] font-semibold text-[#8a452b] underline underline-offset-2"
                      >
                        <AlertCircle className="h-3 w-3" aria-hidden="true" />
                        <RefreshCw className="h-2.5 w-2.5" aria-hidden="true" />
                        Muat Ulang
                      </button>
                    ) : (
                      <div className="hidden items-center gap-1 sm:flex">
                        <button
                          type="button"
                          onClick={() => onSplitClip(activeClip.id, playheadSec)}
                          aria-label={`Potong ${sound.name} di posisi playhead`}
                          title="Potong di playhead (S)"
                          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-border bg-background text-secondary transition-colors hover:border-accent hover:text-[#8a5b2d]"
                        >
                          <Scissors className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateClip(activeClip.id)}
                          aria-label={`Duplikat ${sound.name}`}
                          title="Duplikat clip (Ctrl+D)"
                          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-border bg-background text-secondary transition-colors hover:border-primary/40 hover:text-primary"
                        >
                          <Copy className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteClip(activeClip.id)}
                          aria-label={`Hapus ${sound.name} dari timeline`}
                          title="Hapus clip (Delete)"
                          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-border bg-background text-secondary transition-colors hover:border-[#c0562b]/40 hover:text-[#8a452b]"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>



                  {/* Track area: semua clip dengan soundId sama */}
                  <div
                    className="relative shrink-0"
                    style={{
                      width: trackWidth,
                      height: LANE_HEIGHT,
                      backgroundImage:
                        "linear-gradient(to right, rgba(228,222,210,0.6) 1px, transparent 1px)",
                      backgroundSize: `${pxPerSec}px 100%`,
                    }}
                    onPointerDown={(e) => {
                      if (e.target !== e.currentTarget) return;
                      seekFromPointer(e);
                      onClearSelection();
                    }}
                  >
                    {laneClips.map((clip) => (
                      <TimelineClip
                        key={clip.id}
                        clip={clip}
                        sound={sound}
                        pxPerSec={pxPerSec}
                        isSelected={selectedClipIds.has(clip.id)}
                        isPlaying={isPlaying}
                        isLoading={isLoading}
                        isError={isError}
                        onSelect={onSelectClip}
                        onMove={onMoveClip}
                        onTrim={onTrimClip}
                      />
                    ))}
                  </div>
                </div>
              );
            })}

            {/* Playhead line melintasi semua lane */}
            <div
              className="pointer-events-none absolute inset-y-0 z-30 w-px bg-accent"
              style={{
                left: `calc(var(--lane-header-w) + ${playheadSec * pxPerSec}px)`,
              }}
            >
              <span className="absolute top-0 -left-0.75 h-2 w-2 rotate-45 rounded-xs bg-accent" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
