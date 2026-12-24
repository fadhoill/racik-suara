"use client";

import { memo, useRef } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { Loader2, Repeat, VolumeX } from "lucide-react";
import { getSoundIcon } from "@/lib/icon-map";
import { formatSeconds } from "@/lib/timeline";
import type { SoundDTO, TimelineClip as TimelineClipModel } from "@/types/soundscape";

interface TimelineClipProps {
  clip: TimelineClipModel;
  sound: SoundDTO;
  pxPerSec: number;
  isSelected: boolean;
  isPlaying: boolean;
  isLoading: boolean;
  isError: boolean;
  onSelect: (clipId: string, additive: boolean) => void;
  onMove: (clipId: string, startSec: number) => void;
  onTrim: (clipId: string, edge: "start" | "end", sec: number) => void;
}

type DragMode = "move" | "trim-start" | "trim-end";

interface DragState {
  mode: DragMode;
  startX: number;
  origStart: number;
  origEnd: number;
}

function TimelineClipComponent({
  clip,
  sound,
  pxPerSec,
  isSelected,
  isPlaying,
  isLoading,
  isError,
  onSelect,
  onMove,
  onTrim,
}: TimelineClipProps) {
  const dragRef = useRef<DragState | null>(null);
  const Icon = getSoundIcon(sound.icon);

  const isAudible = clip.volume > 0 && !clip.muted;
  const left = clip.startSec * pxPerSec;
  const width = Math.max(clip.durationSec * pxPerSec, 10);

  const beginDrag = (e: ReactPointerEvent<HTMLElement>, mode: DragMode) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Pointer capture may fail for synthetic events
    }
    dragRef.current = {
      mode,
      startX: e.clientX,
      origStart: clip.startSec,
      origEnd: clip.startSec + clip.durationSec,
    };
    onSelect(clip.id, e.shiftKey || e.metaKey || e.ctrlKey);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const deltaSec = (e.clientX - drag.startX) / pxPerSec;
    if (drag.mode === "move") {
      onMove(clip.id, drag.origStart + deltaSec);
    } else if (drag.mode === "trim-start") {
      onTrim(clip.id, "start", drag.origStart + deltaSec);
    } else {
      onTrim(clip.id, "end", drag.origEnd + deltaSec);
    }
  };

  const endDrag = (e: ReactPointerEvent<HTMLElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore capture release errors
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Clip ${sound.name}, mulai ${formatSeconds(clip.startSec)}, durasi ${formatSeconds(clip.durationSec)}`}
      aria-pressed={isSelected}
      onPointerDown={(e) => beginDrag(e, "move")}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(clip.id, e.shiftKey || e.metaKey || e.ctrlKey);
        }
      }}
      style={{ left, width }}
      className={`group absolute top-1.5 bottom-1.5 flex touch-none items-center overflow-hidden rounded-xl border text-left transition-shadow select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${
        isSelected
          ? "z-20 border-accent ring-2 ring-accent/60"
          : isAudible
            ? "border-primary/40"
            : "border-border"
      } ${
        isAudible
          ? "bg-primary text-surface"
          : "bg-background/80 text-secondary"
      } ${isPlaying && isAudible ? "shadow-[0_0_0_2px_rgba(194,142,89,0.25)]" : ""} cursor-grab active:cursor-grabbing`}
    >
      {/* Left trim handle */}
      <span
        onPointerDown={(e) => beginDrag(e, "trim-start")}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        aria-hidden="true"
        title="Potong / geser tepi kiri"
        className="absolute inset-y-0 left-0 z-10 w-2 cursor-ew-resize bg-surface/25 opacity-0 transition-opacity group-hover:opacity-100"
      />

      <div className="flex min-w-0 flex-1 items-center gap-1.5 px-2.5">
        {isLoading ? (
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
        ) : (
          <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        )}
        <span className="truncate text-[11px] font-semibold">{sound.name}</span>
        {clip.loop && (
          <Repeat className="h-3 w-3 shrink-0 opacity-70" aria-hidden="true" />
        )}
        {clip.muted && (
          <VolumeX className="h-3 w-3 shrink-0 opacity-80" aria-hidden="true" />
        )}
        {isError && (
          <span
            className="h-2 w-2 shrink-0 rounded-full bg-[#c0562b]"
            aria-hidden="true"
            title="Gagal memuat audio"
          />
        )}
        <span className="ml-auto hidden shrink-0 text-[10px] font-medium opacity-70 sm:inline">
          {formatSeconds(clip.durationSec)}
        </span>
      </div>

      {/* Right trim handle */}
      <span
        onPointerDown={(e) => beginDrag(e, "trim-end")}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        aria-hidden="true"
        title="Potong / geser tepi kanan"
        className="absolute inset-y-0 right-0 z-10 w-2 cursor-ew-resize bg-surface/25 opacity-0 transition-opacity group-hover:opacity-100"
      />
    </div>
  );
}

export const TimelineClip = memo(TimelineClipComponent);
