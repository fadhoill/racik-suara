import Link from "next/link";
import { ArrowRight, AudioLines, ListMusic, Tag } from "lucide-react";
import { getAdminStats } from "@/lib/admin-data";

export const instant = false;

export default async function AdminOverviewPage() {
  const stats = await getAdminStats();

  const cards = [
    {
      href: "/admin/sounds",
      label: "Audio",
      icon: AudioLines,
      value: stats.activeSounds,
      total: stats.totalSounds,
      hint: "suara aktif dari total",
    },
    {
      href: "/admin/presets",
      label: "Preset",
      icon: ListMusic,
      value: stats.activePresets,
      total: stats.totalPresets,
      hint: "preset aktif dari total",
    },
  ];

  return (
    <div className="space-y-8">
      <section className="space-y-1.5">
        <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          Ringkasan Konten
        </h1>
        <p className="text-sm text-muted-ink">
          Kelola audio dan preset yang tampil di halaman publik Racik Bunyi.
          Perubahan langsung diterapkan ke katalog setelah disimpan.
        </p>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href}
              href={card.href}
              className="group rounded-2xl border border-border bg-surface p-5 transition-colors hover:border-primary/40"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <ArrowRight
                  className="h-4 w-4 text-secondary transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-4 text-xs font-medium uppercase tracking-wider text-secondary">
                {card.label}
              </p>
              <p className="mt-1 font-serif text-3xl font-semibold tabular-nums text-ink">
                {card.value}
                <span className="ml-1 text-base font-normal text-muted-ink">
                  / {card.total}
                </span>
              </p>
              <p className="mt-1 text-xs text-muted-ink">{card.hint}</p>
            </Link>
          );
        })}

        <div className="rounded-2xl border border-border bg-surface p-5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-accent/15 text-accent">
            <Tag className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <p className="mt-4 text-xs font-medium uppercase tracking-wider text-secondary">
            Kategori
          </p>
          <p className="mt-1 font-serif text-3xl font-semibold tabular-nums text-ink">
            {stats.totalCategories}
          </p>
          <p className="mt-1 text-xs text-muted-ink">
            kategori dari data seed
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <h2 className="font-serif text-lg font-semibold text-ink">
          Panduan singkat
        </h2>
        <ul className="mt-3 space-y-2 text-sm text-muted-ink">
          <li>
            • Menu <strong className="font-semibold text-ink">Audio</strong>{" "}
            untuk menambah suara baru (unggah file MP3/WAV), mengubah metadata,
            menonaktifkan, atau menghapus suara.
          </li>
          <li>
            • Menu <strong className="font-semibold text-ink">Preset</strong>{" "}
            untuk mengatur kombinasi suara dan volume preset suasana.
          </li>
          <li>
            • Suara/preset non-aktif tidak muncul di katalog publik, tapi tetap
            tersimpan dan bisa diaktifkan kembali.
          </li>
        </ul>
      </section>
    </div>
  );
}
