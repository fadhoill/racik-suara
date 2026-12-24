"use client";

import Link from "next/link";
import { ArrowRight, Plus, Sparkles } from "lucide-react";
import type { PresetDTO } from "@/types/soundscape";

interface PresetShelfProps {
  presets: PresetDTO[];
}

export function PresetShelf({ presets }: PresetShelfProps) {
  return (
    <section aria-labelledby="preset-heading" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
            <h2
              id="preset-heading"
              className="font-serif text-xl font-medium text-ink sm:text-2xl"
            >
              Mulai dari Preset atau Racik Sendiri
            </h2>
          </div>
          <p className="text-xs text-muted-ink sm:text-sm">
            Pilih preset siap pakai untuk langsung membuka editor multi-track
            mixer, atau mulai dari kanvas kosong.
          </p>
        </div>

        <Link
          href="/mixer?mode=custom"
          className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-surface shadow-[0_4px_14px_rgba(41,72,59,0.24)] transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 sm:self-auto"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Custom dari Nol</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {presets.map((preset) => (
          <Link
            key={preset.id}
            href={`/mixer?preset=${encodeURIComponent(preset.slug)}`}
            className="group flex flex-col justify-between gap-4 rounded-2xl border border-border bg-surface/90 p-5 text-left transition-all hover:border-accent/70 hover:bg-surface hover:shadow-[0_8px_24px_-12px_rgba(41,72,59,0.24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          >
            <div className="space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <span className="font-serif text-base font-semibold text-ink transition-colors group-hover:text-primary">
                  {preset.name}
                </span>
                <span className="shrink-0 rounded-full bg-secondary/15 px-2.5 py-0.5 text-[11px] font-medium text-[#4d6652]">
                  {preset.moodTag}
                </span>
              </div>
              <p className="line-clamp-2 text-xs leading-relaxed text-muted-ink">
                {preset.description}
              </p>
            </div>

            <div className="flex items-center justify-between text-xs font-medium">
              <span className="text-secondary">
                {preset.sounds.length} lapisan suara
              </span>
              <span className="inline-flex items-center gap-1 text-primary transition-transform group-hover:translate-x-0.5">
                <span>Buka Mixer</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
