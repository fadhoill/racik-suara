"use client";

import { getSoundIcon } from "@/lib/icon-map";
import type { CategoryDTO } from "@/types/soundscape";

interface CategoryTabsProps {
  categories: CategoryDTO[];
  selectedCategory: string;
  totalSoundCount: number;
  countByCategory: Map<string, number>;
  activeCountByCategory?: Map<string, number>;
  totalActiveCount?: number;
  onSelectCategory: (slug: string) => void;
}

export function CategoryTabs({
  categories,
  selectedCategory,
  totalSoundCount,
  countByCategory,
  activeCountByCategory,
  totalActiveCount = 0,
  onSelectCategory,
}: CategoryTabsProps) {
  return (
    <nav
      aria-label="Filter kategori suara"
      className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
    >
      <button
        type="button"
        onClick={() => onSelectCategory("all")}
        aria-pressed={selectedCategory === "all"}
        className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
          selectedCategory === "all"
            ? "border-primary bg-primary text-surface shadow-[0_2px_8px_rgba(41,72,59,0.2)]"
            : "border-border bg-surface text-ink hover:border-secondary/60"
        }`}
      >
        <span>Semua</span>
        <span
          className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
            selectedCategory === "all"
              ? "bg-surface/20 text-surface"
              : "bg-background text-secondary"
          }`}
        >
          {totalActiveCount > 0 ? `${totalActiveCount}/${totalSoundCount}` : totalSoundCount}
        </span>
      </button>

      {categories.map((category) => {
        const Icon = getSoundIcon(category.icon);
        const isSelected = selectedCategory === category.slug;
        const activeInCat = activeCountByCategory?.get(category.slug) ?? 0;
        const totalInCat = countByCategory.get(category.slug) ?? 0;

        return (
          <button
            key={category.id}
            type="button"
            onClick={() => onSelectCategory(category.slug)}
            aria-pressed={isSelected}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
              isSelected
                ? "border-primary bg-primary text-surface shadow-[0_2px_8px_rgba(41,72,59,0.2)]"
                : "border-border bg-surface text-ink hover:border-secondary/60"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{category.name}</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                isSelected
                  ? "bg-surface/20 text-surface"
                  : activeInCat > 0
                    ? "bg-accent/20 text-[#8a5b2d]"
                    : "bg-background text-secondary"
              }`}
            >
              {activeInCat > 0 ? `${activeInCat} dipilih` : totalInCat}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
