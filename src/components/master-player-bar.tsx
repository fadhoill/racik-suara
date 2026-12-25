"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  ChevronDown,
  Download,
  Loader2,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from "lucide-react";
import { EXPORT_FORMAT_OPTIONS } from "@/lib/constants";
import { formatTimecode } from "@/lib/timeline";
import type { ExportFormat } from "@/types/soundscape";

interface MasterPlayerBarProps {
  isPlaying: boolean;
  masterVolume: number;
  activeCount: number;
  activePresetName: string | null;
  playheadSec: number;
  timelineDurationSec: number;
  isPresetLoading?: boolean;
  onTogglePlayAll: () => void;
  onMasterVolumeChange: (volume: number) => void;
  onOpenExport: (format: ExportFormat) => void;
}

export function MasterPlayerBar({
  isPlaying,
  masterVolume,
  activeCount,
  activePresetName,
  playheadSec,
  timelineDurationSec,
  isPresetLoading = false,
  onTogglePlayAll,
  onMasterVolumeChange,
  onOpenExport,
}: MasterPlayerBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const sliderStyle = {
    "--progress": `${masterVolume}%`,
  } as CSSProperties;

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (activeCount === 0) setMenuOpen(false);
  }, [activeCount]);

  const handleSelectFormat = (format: ExportFormat) => {
    setMenuOpen(false);
    onOpenExport(format);
  };

  return (
    <div className="sticky top-0 z-40 w-full border-b border-border/60 bg-background/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-2.5 px-4 py-2.5 sm:flex-nowrap sm:gap-4 sm:px-6">
        {/* Play / Pause All */}
        <button
          type="button"
          onClick={onTogglePlayAll}
          disabled={activeCount === 0 || isPresetLoading}
          aria-busy={isPresetLoading}
          aria-label={
            isPresetLoading
              ? "Sedang memuat preset"
              : isPlaying
                ? "Jeda semua suara"
                : "Putar semua suara"
          }
          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-primary text-surface shadow-[0_4px_12px_rgba(41,72,59,0.3)] transition-all hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:cursor-not-allowed disabled:bg-secondary/45 disabled:shadow-none sm:h-11 sm:w-11"
        >
          {isPresetLoading ? (
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          ) : isPlaying ? (
            <Pause className="h-5 w-5 fill-current" aria-hidden="true" />
          ) : (
            <Play
              className="h-5 w-5 translate-x-0.5 fill-current"
              aria-hidden="true"
            />
          )}
        </button>

        {/* Status ringkas + waktu */}
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-ink sm:text-sm">
            {activePresetName ??
              (activeCount > 0 ? "Racikan Kustom" : "Belum ada suara dipilih")}
          </p>
          <p className="truncate text-[11px] text-secondary sm:text-xs">
            <span className="tabular-nums font-medium text-ink">
              {formatTimecode(playheadSec)} /{" "}
              {formatTimecode(timelineDurationSec)}
            </span>
            <span className="hidden md:inline">
              {" · "}
              {isPresetLoading
                ? "Memuat preset..."
                : activeCount === 0
                  ? "Belum ada clip aktif"
                  : `${activeCount} clip aktif · ${isPlaying ? "Sedang diputar" : "Dijeda"}`}
            </span>
          </p>
        </div>

        {/* Master Volume */}
        <div className="order-last flex w-full min-w-0 items-center gap-1.5 sm:order-0 sm:w-auto sm:shrink-0 sm:gap-2">
          {masterVolume === 0 ? (
            <VolumeX
              className="h-4 w-4 shrink-0 text-secondary"
              aria-hidden="true"
            />
          ) : (
            <Volume2
              className="h-4 w-4 shrink-0 text-primary"
              aria-hidden="true"
            />
          )}

          <div className="min-w-0 flex-1 sm:w-36 sm:flex-none sm:shrink-0 md:w-44">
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
          </div>

          <span className="hidden w-9 shrink-0 text-right text-[11px] font-semibold tabular-nums text-ink sm:inline sm:text-xs">
            {masterVolume}%
          </span>
        </div>

        {/* Export dropdown (MP3 / WAV) */}
        <div ref={menuRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            disabled={activeCount === 0}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label="Ekspor audio"
            title="Ekspor audio"
            className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-accent px-2.5 py-2 text-xs font-semibold text-surface shadow-[0_4px_12px_rgba(194,142,89,0.32)] transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:cursor-not-allowed disabled:bg-border disabled:text-secondary disabled:shadow-none sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Ekspor</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${menuOpen ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </button>

          {menuOpen && (
            <div
              role="menu"
              aria-label="Pilih format ekspor"
              className="absolute right-0 top-full z-50 mt-2 w-52 overflow-hidden rounded-2xl border border-border bg-surface p-1.5 shadow-[0_16px_40px_-16px_rgba(23,42,36,0.4)]"
            >
              {EXPORT_FORMAT_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  role="menuitem"
                  onClick={() => handleSelectFormat(option.id)}
                  className="flex w-full cursor-pointer flex-col items-start gap-0.5 rounded-xl px-3 py-2 text-left transition-colors hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
                >
                  <span className="text-xs font-semibold text-ink">
                    Ekspor {option.label}
                  </span>
                  <span className="text-[11px] text-secondary">
                    {option.hint}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
