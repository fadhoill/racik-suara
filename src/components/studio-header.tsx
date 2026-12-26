"use client";

import Link from "next/link";
import { ArrowRight, AudioWaveform, SlidersHorizontal } from "lucide-react";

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
            Racik Suara
          </h1>

          <p className="max-w-xl text-sm leading-relaxed text-muted-ink sm:text-base">
            Cek karakter tiap suara di pustaka, lalu tekan tombol mulai racik
            untuk membuka editor multi-track mixer. Preset siap pakai tersedia
            di dalam mixer, lengkap dengan unduhan file audio langsung dari
            browser.
          </p>
        </div>

        <div className="flex flex-col items-start gap-3 self-start sm:items-end sm:self-end">
          <div className="rounded-2xl border border-border bg-surface px-4 py-2 text-left sm:text-right">
            <p className="text-[10px] font-medium uppercase tracking-wider text-secondary">
              Koleksi
            </p>
            <p className="text-xs font-semibold tabular-nums text-ink">
              {totalSounds} suara · {totalPresets} preset
            </p>
          </div>
        </div>
      </div>

      {/* Primary call to action — the main entry point to the mixer */}
      <div className="mt-6 rounded-3xl border border-primary/20 bg-surface/95 p-5 shadow-[0_12px_32px_-20px_rgba(41,72,59,0.45)] sm:mt-8 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h2 className="font-serif text-lg font-semibold text-ink sm:text-xl">
              Siap meracik suasana?
            </h2>
            <p className="max-w-md text-xs leading-relaxed text-muted-ink sm:text-sm">
              Buka mixer multi-track untuk memilih preset siap pakai atau
              menyusun lapisan suara dari nol, lalu unduh hasilnya sebagai file
              audio.
            </p>
          </div>

          <Link
            href="/mixer?mode=custom"
            className="group inline-flex shrink-0 items-center justify-center gap-2.5 self-stretch rounded-full bg-primary px-7 py-4 text-sm font-semibold text-surface shadow-[0_10px_26px_-8px_rgba(41,72,59,0.6)] transition-all hover:bg-primary-hover hover:shadow-[0_14px_30px_-8px_rgba(41,72,59,0.7)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-2 focus-visible:ring-offset-surface sm:self-auto sm:text-base"
          >
            <SlidersHorizontal className="h-4.5 w-4.5" aria-hidden="true" />
            <span>Mulai Racik</span>
            <ArrowRight
              className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>
      </div>
    </header>
  );
}
