import type { Metadata } from "next";
import { Suspense } from "react";
import { MixerEditor } from "@/components/mixer-editor";
import { getCatalog } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Multi-Track Mixer — Racik Bunyi",
  description:
    "Editor multi-track ambient mixer untuk memadukan lapisan suara latar dan mengekspor hasilnya sebagai file MP3 atau WAV.",
};

async function MixerLoader() {
  const catalog = await getCatalog();
  return (
    <Suspense fallback={<MixerSkeleton />}>
      <MixerEditor catalog={catalog} />
    </Suspense>
  );
}

function MixerSkeleton() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 px-4 py-10 sm:px-6">
      <div className="h-12 w-64 animate-pulse rounded-2xl bg-border/80" />
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-20 animate-pulse rounded-2xl border border-border bg-surface/80"
          />
        ))}
      </div>
    </div>
  );
}

export default function MixerPage() {
  return (
    <Suspense fallback={<MixerSkeleton />}>
      <MixerLoader />
    </Suspense>
  );
}
