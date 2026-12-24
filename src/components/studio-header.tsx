"use client";

import Link from "next/link";
import { AudioWaveform, SlidersHorizontal } from "lucide-react";

interface StudioHeaderProps {
  totalSounds: number;
  totalPresets: number;
}

export function StudioHeader({ totalSounds, totalPresets }: StudioHeaderProps) {
  return (
    <header className="w-full pt-10 pb-6 sm:pt-12 sm:pb-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/80 px-3 py-1 text-xs font-medium text-secondary">
            <AudioWaveform className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Studio suara latar tanpa akun</span>
          </div>

          <h1 className="font-serif text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
            Racik Bunyi
          </h1>

          <p className="max-w-xl text-sm leading-relaxed text-muted-ink sm:text-base">
            Jelajahi dan cek karakter tiap suara di pustaka, lalu buka editor
            multi-track mixer untuk meracik suasana dan mengunduh file audio
            langsung dari browser.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-end">
          <div className="hidden rounded-2xl border border-border bg-surface px-4 py-2 text-right sm:block">
            <p className="text-[10px] font-medium uppercase tracking-wider text-secondary">
              Koleksi
            </p>
            <p className="text-xs font-semibold tabular-nums text-ink">
              {totalSounds} suara · {totalPresets} preset
            </p>
          </div>

          <Link
            href="/mixer?mode=custom"
            className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-surface px-4 py-2.5 text-xs font-semibold text-primary transition-colors hover:border-primary hover:bg-[#faf5ea] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Buka Mixer</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
