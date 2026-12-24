"use client";

import type { CSSProperties } from "react";
import { Copy, Repeat, Scissors, Trash2, Volume2, VolumeX } from "lucide-react";
import { getSoundIcon } from "@/lib/icon-map";
import { formatSeconds, formatTimecode } from "@/lib/timeline";
import type { SoundDTO, TimelineClip } from "@/types/soundscape";

interface ClipInspectorProps {
  clip: TimelineClip | null;
  sound: SoundDTO | null;
  categoryName: string;
  playheadSec: number;
  onVolumeChange: (clipId: string, volume: number) => void;
  onToggleMute: (clipId: string) => void;
  onToggleLoop: (clipId: string) => void;
  onSplitAtPlayhead: (clipId: string, atSec: number) => void;
  onDuplicate: (clipId: string) => void;
  onDelete: (clipId: string) => void;
}

export function ClipInspector({
  clip,
  sound,
  categoryName,
  playheadSec,
  onVolumeChange,
  onToggleMute,
  onToggleLoop,
  onSplitAtPlayhead,
  onDuplicate,
  onDelete,
}: ClipInspectorProps) {
  if (!clip || !sound) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-surface/60 px-4 py-3.5 text-xs leading-relaxed text-secondary">
        Klik salah satu clip di timeline untuk mengatur volume, mute, loop, atau
        memotongnya di posisi playhead.
      </div>
    );
  }

  const Icon = getSoundIcon(sound.icon);
  const isAudible = clip.volume > 0 && !clip.muted;
  const isMutedWithVolume = clip.volume > 0 && clip.muted;
  const canSplit =
    playheadSec > clip.startSec + 0.25 &&
    playheadSec < clip.startSec + clip.durationSec - 0.25;

  const sliderStyle = {
    "--progress": `${clip.volume}%`,
  } as CSSProperties;

  return (
    <div
      className={`rounded-2xl border p-4 transition-all sm:px-5 sm:py-4 ${
        isAudible
          ? "border-primary/30 bg-surface shadow-[0_6px_22px_-14px_rgba(41,72,59,0.28)]"
          : "border-border bg-surface/75"
      }`}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
        <div className="flex min-w-0 items-center gap-3 sm:w-[240px] sm:shrink-0">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${
              isAudible
                ? "bg-primary text-surface"
                : "bg-background text-secondary"
            }`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <h3 className="truncate text-sm font-semibold text-ink">
              {sound.name}
            </h3>
            <p className="truncate text-[11px] text-secondary">
              {categoryName} · {formatTimecode(clip.startSec)} →{" "}
              {formatTimecode(clip.startSec + clip.durationSec)}
            </p>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleMute(clip.id)}
              aria-label={
                clip.muted
                  ? `Bunyikan kembali ${sound.name}`
                  : `Bisukan sementara ${sound.name}`
              }
              title={clip.muted ? "Bunyikan kembali" : "Bisukan sementara"}
              className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
                isMutedWithVolume
                  ? "border-accent/60 bg-accent/15 text-[#8a5b2d]"
                  : isAudible
                    ? "border-primary/25 bg-primary/8 text-primary hover:bg-primary/15"
                    : "border-border bg-background text-secondary hover:text-ink"
              }`}
            >
              {isMutedWithVolume || clip.volume === 0 ? (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <div className="flex flex-1 items-center gap-3 rounded-xl border border-border/80 bg-background/60 px-3.5 py-2.5">
              <input
                id={`clip-vol-${clip.id}`}
                type="range"
                min={0}
                max={100}
                step={1}
                value={clip.volume}
                style={sliderStyle}
                onChange={(e) => onVolumeChange(clip.id, Number(e.target.value))}
                aria-label={`Volume ${sound.name}`}
                className={`rb-slider ${
                  isMutedWithVolume
                    ? "is-muted"
                    : clip.volume === 0
                      ? "is-idle"
                      : ""
                }`}
              />
              <span
                className={`w-11 shrink-0 text-right text-xs font-semibold tabular-nums ${
                  isAudible ? "text-primary" : "text-secondary"
                }`}
              >
                {clip.volume}%
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="rounded-full border border-border bg-background/70 px-2.5 py-1 font-medium tabular-nums text-secondary">
              durasi {formatSeconds(clip.durationSec)}
            </span>
            <span className="rounded-full border border-border bg-background/70 px-2.5 py-1 font-medium tabular-nums text-secondary">
              offset {formatSeconds(clip.offsetSec)}
            </span>
            <button
              type="button"
              onClick={() => onToggleLoop(clip.id)}
              aria-pressed={clip.loop}
              title={
                clip.loop
                  ? "Clip diulang sampai durasi habis"
                  : "Clip diputar sekali"
              }
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 font-medium transition-colors ${
                clip.loop
                  ? "border-primary/35 bg-primary/10 text-primary"
                  : "border-border bg-background/70 text-secondary hover:border-secondary/60"
              }`}
            >
              <Repeat className="h-3 w-3" aria-hidden="true" />
              {clip.loop ? "Loop" : "Sekali"}
            </button>
          </div>
        </div>


        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSplitAtPlayhead(clip.id, playheadSec)}
            disabled={!canSplit}
            aria-label="Potong clip di posisi playhead"
            title={
              canSplit
                ? "Potong di playhead (S)"
                : "Pindahkan playhead ke dalam clip untuk memotong"
            }
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-border bg-background text-ink transition-colors hover:border-accent hover:text-[#8a5b2d] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Scissors className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onDuplicate(clip.id)}
            aria-label={`Duplikat ${sound.name}`}
            title="Duplikat clip (Ctrl+D)"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-border bg-background text-ink transition-colors hover:border-primary/40 hover:text-primary"
          >
            <Copy className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(clip.id)}
            aria-label={`Hapus ${sound.name} dari timeline`}
            title="Hapus clip (Delete)"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-transparent text-secondary transition-colors hover:border-border hover:bg-background hover:text-[#8a452b]"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

