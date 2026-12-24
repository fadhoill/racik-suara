import { Suspense } from "react";
import { SoundscapeHome } from "@/components/soundscape-home";
import { getCatalog } from "@/lib/catalog";

async function HomeLoader() {
  const catalog = await getCatalog();
  return <SoundscapeHome catalog={catalog} />;
}

function HomeSkeleton() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6">
      <div className="space-y-3 pb-8">
        <div className="h-6 w-52 animate-pulse rounded-full bg-border/80" />
        <div className="h-12 w-72 animate-pulse rounded-2xl bg-border/80" />
        <div className="h-4 w-full max-w-md animate-pulse rounded-full bg-border/60" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="h-32 animate-pulse rounded-2xl border border-border bg-surface/80"
          />
        ))}
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeLoader />
    </Suspense>
  );
}
