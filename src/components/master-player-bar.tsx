"use client";

import type { CSSProperties } from "react";
import { Download, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { formatTimecode } from "@/lib/timeline";

interface MasterPlayerBarProps {
  isPlaying: boolean;
  masterVolume: number;
  activeCount: number;
  activePresetName: string | null;
  playheadSec: number;
  timelineDurationSec: number;
  onTogglePlayAll: () => void;
  onMasterVolumeChange: (volume: number) => void;
  onOpenExport: () => void;
}

export function MasterPlayerBar({
  isPlaying,
  masterVolume,
  activeCount,
  activePresetName,
  playheadSec,
  timelineDurationSec,
  onTogglePlayAll,
  onMasterVolumeChange,
  onOpenExport,
}: MasterPlayerBarProps) {
  const sliderStyle = {
    "--progress": `${masterVolume}%`,
  } as CSSProperties;

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 px-3 pb-3 sm:px-6 sm:pb-5 pointer-events-none">
      <div className="pointer-events-auto mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface/95 px-4 py-3 shadow-[0_14px_40px_-14px_rgba(23,42,36,0.28)] backdrop-blur-md sm:flex-nowrap sm:gap-5 sm:px-5 sm:py-3.5">
        {/* Play / Pause All + status ringkas */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onTogglePlayAll}
            disabled={activeCount === 0}
            aria-label={isPlaying ? "Jeda semua suara" : "Putar semua suara"}
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-primary text-surface shadow-[0_4px_12px_rgba(41,72,59,0.3)] transition-all hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:cursor-not-allowed disabled:bg-secondary/45 disabled:shadow-none"
          >
            {isPlaying ? (
              <Pause className="h-5 w-5 fill-current" aria-hidden="true" />
            ) : (
              <Play className="h-5 w-5 translate-x-0.5 fill-current" aria-hidden="true" />
            )}
          </button>

          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">
              {activePresetName ??
                (activeCount > 0 ? "Racikan Kustom" : "Belum ada suara dipilih")}
            </p>
            <p className="text-xs text-secondary">
              <span className="tabular-nums font-medium text-ink">
                {formatTimecode(playheadSec)} / {formatTimecode(timelineDurationSec)}
              </span>
              {" · "}
              {activeCount === 0
                ? "Belum ada clip aktif"
                : `${activeCount} clip aktif · ${isPlaying ? "Sedang diputar" : "Dijeda"}`}
            </p>
          </div>
        </div>

        {/* Master Volume */}
        <div className="order-3 flex w-full items-center gap-3 sm:order-2 sm:w-auto sm:min-w-[200px] sm:max-w-[260px] sm:flex-1">
          {masterVolume === 0 ? (
            <VolumeX className="h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
          ) : (
            <Volume2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          )}

          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={masterVolume}
            style={sliderStyle}
            onChange={(e) => onMasterVolumeChange(Number(e.target.value))}
            aria-label="Master Volume"
            className="rb-slider is-master"
          />

          <span className="w-10 shrink-0 text-right text-xs font-semibold tabular-nums text-ink">
            {masterVolume}%
          </span>
        </div>

        {/* Export WAV */}
        <button
          type="button"
          onClick={onOpenExport}
          disabled={activeCount === 0}
          className="order-2 inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full bg-accent px-4 py-2.5 text-sm font-semibold text-surface shadow-[0_4px_12px_rgba(194,142,89,0.32)] transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:cursor-not-allowed disabled:bg-border disabled:text-secondary disabled:shadow-none sm:order-3"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Ekspor WAV</span>
          <span className="sm:hidden">Ekspor</span>
        </button>
      </div>
    </div>
  );
}
