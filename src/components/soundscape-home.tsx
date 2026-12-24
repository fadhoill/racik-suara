"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Headphones, Square } from "lucide-react";
import { PreviewPlayer, type PreviewState } from "@/lib/audio/preview-player";
import type { CatalogDTO, SoundDTO } from "@/types/soundscape";
import { CategoryTabs } from "./category-tabs";
import { PresetShelf } from "./preset-shelf";
import { SoundCard } from "./sound-card";
import { StudioHeader } from "./studio-header";

interface SoundscapeHomeProps {
  catalog: CatalogDTO;
}

const INITIAL_PREVIEW: PreviewState = {
  soundId: null,
  status: "idle",
};

export function SoundscapeHome({ catalog }: SoundscapeHomeProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [preview, setPreview] = useState<PreviewState>(INITIAL_PREVIEW);
  const previewRef = useRef<PreviewPlayer | null>(null);

  useEffect(() => {
    const player = new PreviewPlayer(setPreview);
    previewRef.current = player;
    return () => {
      player.dispose();
      previewRef.current = null;
    };
  }, []);

  const categoryNameBySlug = useMemo(
    () => new Map(catalog.categories.map((c) => [c.slug, c.name])),
    [catalog.categories],
  );

  const countByCategory = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of catalog.sounds) {
      counts.set(s.categorySlug, (counts.get(s.categorySlug) ?? 0) + 1);
    }
    return counts;
  }, [catalog.sounds]);

  const visibleSounds = useMemo(() => {
    if (selectedCategory === "all") return catalog.sounds;
    return catalog.sounds.filter((s) => s.categorySlug === selectedCategory);
  }, [catalog.sounds, selectedCategory]);

  const previewingSound = useMemo(
    () =>
      preview.soundId
        ? catalog.sounds.find((s) => s.id === preview.soundId) ?? null
        : null,
    [catalog.sounds, preview.soundId],
  );

  const handleTogglePreview = useCallback((sound: SoundDTO) => {
    previewRef.current?.toggle(sound);
  }, []);

  const handleStopPreview = useCallback(() => {
    previewRef.current?.stop();
  }, []);

  return (
    <div className="flex min-h-screen flex-col">
      <div className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 sm:px-6">
        <StudioHeader
          totalSounds={catalog.sounds.length}
          totalPresets={catalog.presets.length}
        />

        <main className="space-y-12">
          <PresetShelf presets={catalog.presets} />

          <section aria-labelledby="library-heading" className="space-y-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Headphones className="h-4 w-4 text-primary" aria-hidden="true" />
                    <h2
                      id="library-heading"
                      className="font-serif text-xl font-medium text-ink sm:text-2xl"
                    >
                      Pustaka Suara (Cek Audio)
                    </h2>
                  </div>
                  <p className="text-xs text-muted-ink sm:text-sm">
                    Dengarkan pratinjau singkat tiap suara untuk mengenal
                    karakternya sebelum meracik di multi-track mixer.
                  </p>
                </div>

                <span className="text-xs text-secondary">
                  {visibleSounds.length} suara
                </span>
              </div>

              <CategoryTabs
                categories={catalog.categories}
                selectedCategory={selectedCategory}
                totalSoundCount={catalog.sounds.length}
                countByCategory={countByCategory}
                onSelectCategory={setSelectedCategory}
              />
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {visibleSounds.map((sound) => {
                const isTarget = preview.soundId === sound.id;
                return (
                  <SoundCard
                    key={sound.id}
                    sound={sound}
                    categoryName={
                      categoryNameBySlug.get(sound.categorySlug) ?? "Suara"
                    }
                    previewStatus={isTarget ? preview.status : "idle"}
                    errorMessage={isTarget ? preview.errorMessage : undefined}
                    onTogglePreview={handleTogglePreview}
                  />
                );
              })}
            </div>
          </section>
        </main>
      </div>

      {/* Floating preview pill — only visible while checking an audio card */}
      {previewingSound &&
        (preview.status === "playing" || preview.status === "loading") && (
          <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
            <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-accent/50 bg-surface/95 py-2 pr-2.5 pl-4 shadow-[0_12px_30px_-10px_rgba(23,42,36,0.3)] backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
              <span className="text-xs font-medium text-ink">
                {preview.status === "loading" ? "Memuat" : "Pratinjau"}:{" "}
                <strong className="font-semibold">{previewingSound.name}</strong>
              </span>
              <button
                type="button"
                onClick={handleStopPreview}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-[11px] font-semibold text-surface transition-colors hover:bg-primary-hover"
              >
                <Square className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                <span>Hentikan</span>
              </button>
            </div>
          </div>
        )}
    </div>
  );
}
