"use client";

import type { ReactNode } from "react";
import { AlertCircle, Loader2, Play, Square } from "lucide-react";
import type { PreviewStatus } from "@/lib/audio/preview-player";
import { getSoundIcon } from "@/lib/icon-map";
import type { SoundDTO } from "@/types/soundscape";

interface SoundCardProps {
  sound: SoundDTO;
  categoryName: string;
  previewStatus: PreviewStatus;
  errorMessage?: string;
  onTogglePreview: (sound: SoundDTO) => void;
  actionSlot?: ReactNode;
}

export function SoundCard({
  sound,
  categoryName,
  previewStatus,
  errorMessage,
  onTogglePreview,
  actionSlot,
}: SoundCardProps) {
  const Icon = getSoundIcon(sound.icon);
  const isPlaying = previewStatus === "playing";
  const isLoading = previewStatus === "loading";
  const isError = previewStatus === "error";

  return (
    <article
      className={`flex flex-col justify-between gap-4 rounded-2xl border p-4 transition-all sm:p-5 ${
        isPlaying
          ? "border-accent/60 bg-surface shadow-[0_8px_24px_-12px_rgba(194,142,89,0.45)] ring-1 ring-accent/25"
          : "border-border bg-surface/90 hover:border-secondary/60 hover:bg-surface"
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${
            isPlaying
              ? "bg-accent text-surface"
              : "bg-background text-primary"
          }`}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="truncate text-[15px] font-semibold text-ink">
              {sound.name}
            </h3>
            {isPlaying && (
              <span
                className="flex h-3.5 shrink-0 items-end gap-[2px]"
                aria-hidden="true"
              >
                <span
                  className="rb-eq-bar h-3.5 w-[3px] rounded-full bg-accent"
                  style={{ animationDelay: "0ms" }}
                />
                <span
                  className="rb-eq-bar h-3.5 w-[3px] rounded-full bg-accent"
                  style={{ animationDelay: "180ms" }}
                />
                <span
                  className="rb-eq-bar h-3.5 w-[3px] rounded-full bg-accent"
                  style={{ animationDelay: "360ms" }}
                />
              </span>
            )}
          </div>

          <p className="line-clamp-2 text-xs leading-relaxed text-muted-ink">
            {sound.description}
          </p>

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="inline-block rounded-full bg-background px-2 py-0.5 text-[10px] font-medium text-secondary">
              {categoryName}
            </span>
            <span className="inline-block rounded-full bg-secondary/10 px-2 py-0.5 text-[10px] font-medium text-muted-ink">
              {sound.loopMode === "interval" ? "Aksen sesekali" : "Latar kontinu"}
            </span>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onTogglePreview(sound)}
            aria-pressed={isPlaying}
            className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
              isPlaying
                ? "border-accent bg-accent/15 text-[#7d5126] hover:bg-accent/25"
                : "border-border bg-background/70 text-ink hover:border-primary/40 hover:bg-[#faf5ea]"
            }`}
          >
            {isLoading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Memuat...</span>
              </>
            ) : isPlaying ? (
              <>
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                <span>Hentikan Pratinjau</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>Cek Audio</span>
              </>
            )}
          </button>

          {actionSlot}
        </div>

        {isError && (
          <p className="inline-flex items-center gap-1.5 text-[11px] text-[#8a452b]">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errorMessage ?? "Gagal memuat pratinjau audio."}</span>
          </p>
        )}
      </div>
    </article>
  );
}
