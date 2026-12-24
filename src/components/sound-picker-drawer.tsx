"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Plus, Search, X } from "lucide-react";
import { PreviewPlayer, type PreviewState } from "@/lib/audio/preview-player";
import type { CategoryDTO, SoundDTO } from "@/types/soundscape";
import { CategoryTabs } from "./category-tabs";
import { SoundCard } from "./sound-card";

interface SoundPickerDrawerProps {
  open: boolean;
  categories: CategoryDTO[];
  sounds: SoundDTO[];
  clipCountBySound: Map<string, number>;
  totalClipCount: number;
  onAddSound: (sound: SoundDTO) => void;
  onClose: () => void;
}

const INITIAL_PREVIEW: PreviewState = { soundId: null, status: "idle" };

export function SoundPickerDrawer({
  open,
  categories,
  sounds,
  clipCountBySound,
  totalClipCount,
  onAddSound,
  onClose,
}: SoundPickerDrawerProps) {
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [query, setQuery] = useState("");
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

  useEffect(() => {
    if (!open) {
      previewRef.current?.stop();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const categoryNameBySlug = useMemo(
    () => new Map(categories.map((c) => [c.slug, c.name])),
    [categories],
  );

  const { countByCategory, activeCountByCategory, activeSoundCount } = useMemo(() => {
    const total = new Map<string, number>();
    const active = new Map<string, number>();
    let activeSounds = 0;
    for (const s of sounds) {
      total.set(s.categorySlug, (total.get(s.categorySlug) ?? 0) + 1);
      if ((clipCountBySound.get(s.id) ?? 0) > 0) {
        active.set(s.categorySlug, (active.get(s.categorySlug) ?? 0) + 1);
        activeSounds++;
      }
    }
    return {
      countByCategory: total,
      activeCountByCategory: active,
      activeSoundCount: activeSounds,
    };
  }, [sounds, clipCountBySound]);

  const filteredSounds = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sounds.filter((s) => {
      if (selectedCategory !== "all" && s.categorySlug !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q)
      );
    });
  }, [sounds, selectedCategory, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-ink/40 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="picker-drawer-title"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-3xl flex-col border-l border-border bg-background shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-4 border-b border-border bg-surface px-5 py-4 sm:px-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-0.5">
              <h2
                id="picker-drawer-title"
                className="font-serif text-xl font-semibold text-ink sm:text-2xl"
              >
                Tambah Clip Suara
              </h2>
              <p className="text-xs text-muted-ink">
                Cek audio terlebih dahulu lalu tambahkan ke timeline. Suara yang
                sama bisa ditambahkan berkali-kali.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup panel tambah suara"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border text-secondary transition-colors hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-secondary"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari suara (mis. hujan, kafe, piano)..."
              className="w-full rounded-full border border-border bg-background py-2 pr-4 pl-10 text-sm text-ink placeholder:text-secondary/80 focus:border-primary focus:outline-none focus:ring-2 focus:ring-accent/35"
            />
          </div>

          <CategoryTabs
            categories={categories}
            selectedCategory={selectedCategory}
            totalSoundCount={sounds.length}
            countByCategory={countByCategory}
            activeCountByCategory={activeCountByCategory}
            totalActiveCount={activeSoundCount}
            onSelectCategory={setSelectedCategory}
          />
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {filteredSounds.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-surface/60 px-6 py-12 text-center">
              <p className="text-sm font-medium text-ink">
                Tidak ada suara yang cocok dengan pencarian &ldquo;{query}&rdquo;.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {filteredSounds.map((sound) => {
                const clipCount = clipCountBySound.get(sound.id) ?? 0;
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
                    onTogglePreview={(s) => previewRef.current?.toggle(s)}
                    actionSlot={
                      <button
                        type="button"
                        onClick={() => {
                          if (isTarget) previewRef.current?.stop();
                          onAddSound(sound);
                        }}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-xs font-semibold text-surface transition-colors hover:bg-primary-hover"
                      >
                        {clipCount > 0 ? (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {clipCount > 0 ? `Tambah lagi ×${clipCount}` : "Tambah"}
                        </span>
                      </button>
                    }
                  />
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border bg-surface px-5 py-3.5 sm:px-6">
          <span className="text-xs font-medium text-secondary">
            {totalClipCount} clip di timeline
          </span>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-full bg-accent px-5 py-2 text-xs font-semibold text-surface transition-colors hover:bg-accent-hover"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
}
