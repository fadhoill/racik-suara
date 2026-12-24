import { asc, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { categories, presets, presetSounds, sounds } from "@/db/schema";
import type {
  CatalogDTO,
  CategoryDTO,
  PresetDTO,
  PresetSoundEntryDTO,
  SoundDTO,
} from "@/types/soundscape";

export async function getCatalog(): Promise<CatalogDTO> {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");

  const [categoryRows, soundRows, presetRows, presetSoundRows] =
    await Promise.all([
      db
        .select({
          id: categories.id,
          slug: categories.slug,
          name: categories.name,
          description: categories.description,
          icon: categories.icon,
          sortOrder: categories.sortOrder,
        })
        .from(categories)
        .orderBy(asc(categories.sortOrder), asc(categories.name)),
      db
        .select({
          id: sounds.id,
          slug: sounds.slug,
          categoryId: sounds.categoryId,
          name: sounds.name,
          description: sounds.description,
          icon: sounds.icon,
          blobUrl: sounds.blobUrl,
          mimeType: sounds.mimeType,
          fileSizeBytes: sounds.fileSizeBytes,
          loopMode: sounds.loopMode,
          minGapSec: sounds.minGapSec,
          maxGapSec: sounds.maxGapSec,
          defaultVolume: sounds.defaultVolume,
          sortOrder: sounds.sortOrder,
        })
        .from(sounds)
        .where(eq(sounds.isActive, true))
        .orderBy(asc(sounds.sortOrder), asc(sounds.name)),
      db
        .select({
          id: presets.id,
          slug: presets.slug,
          name: presets.name,
          description: presets.description,
          moodTag: presets.moodTag,
          sortOrder: presets.sortOrder,
        })
        .from(presets)
        .where(eq(presets.isActive, true))
        .orderBy(asc(presets.sortOrder), asc(presets.name)),
      db
        .select({
          presetId: presetSounds.presetId,
          soundId: presetSounds.soundId,
          volume: presetSounds.volume,
        })
        .from(presetSounds),
    ]);

  const categorySlugById = new Map<string, string>(
    categoryRows.map((c) => [c.id, c.slug]),
  );

  const mappedCategories: CategoryDTO[] = categoryRows;

  const activeSoundIds = new Set(soundRows.map((s) => s.id));
  const mappedSounds: SoundDTO[] = soundRows.map((s) => ({
    ...s,
    categorySlug: categorySlugById.get(s.categoryId) ?? "",
  }));

  const entriesByPreset = new Map<string, PresetSoundEntryDTO[]>();
  for (const row of presetSoundRows) {
    if (!activeSoundIds.has(row.soundId)) continue;
    const list = entriesByPreset.get(row.presetId) ?? [];
    list.push({ soundId: row.soundId, volume: row.volume });
    entriesByPreset.set(row.presetId, list);
  }

  const mappedPresets: PresetDTO[] = presetRows.map((p) => ({
    ...p,
    sounds: entriesByPreset.get(p.id) ?? [],
  }));

  return {
    categories: mappedCategories,
    sounds: mappedSounds,
    presets: mappedPresets,
  };
}
