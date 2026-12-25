import Link from "next/link";
import { AudioLines, ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-background px-6 text-ink">
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(41,72,59,0.12),transparent_38%),radial-gradient(circle_at_bottom_right,rgba(194,142,89,0.12),transparent_32%)]"
      />

      <section className="relative z-10 mx-auto w-full max-w-lg text-center">
        <div className="mx-auto mb-8 flex h-20 w-20 items-center justify-center rounded-full border border-primary/20 bg-primary/10 shadow-[0_0_50px_rgba(41,72,59,0.12)] sm:h-24 sm:w-24">
          <AudioLines className="h-10 w-10 text-primary sm:h-12 sm:w-12" strokeWidth={1.6} />
        </div>

        <p className="mb-3 text-sm font-semibold tracking-[0.28em] text-accent">
          RACIK BUNYI
        </p>
        <h1 className="text-7xl font-black tracking-tight text-ink sm:text-8xl">
          404
        </h1>
        <h2 className="mt-4 text-xl font-semibold sm:text-2xl">
          NYASAR! Halaman tidak ditemukan.
        </h2>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-ink sm:text-base">
            Halaman yang kamu cari tidak ada.
        </p>

        <Link
          href="/"
          className="mt-8 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-bold text-background transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Beranda
        </Link>
      </section>
    </main>
  );
}