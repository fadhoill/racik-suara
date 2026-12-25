import { asc } from "drizzle-orm";
import { db } from "@/db";
import { categories, presets, presetSounds, sounds } from "@/db/schema";
import type {
  AdminCategoryOption,
  AdminPresetRow,
  AdminPresetSoundEntry,
  AdminSoundRow,
  AdminStats,
} from "@/types/admin";

export async function listAdminCategories(): Promise<AdminCategoryOption[]> {
  return db
    .select({
      id: categories.id,
      slug: categories.slug,
      name: categories.name,
    })
    .from(categories)
    .orderBy(asc(categories.sortOrder), asc(categories.name));
}

export async function listAdminSounds(): Promise<AdminSoundRow[]> {
  const [categoryRows, soundRows] = await Promise.all([
    db
      .select({
        id: categories.id,
        slug: categories.slug,
        name: categories.name,
      })
      .from(categories),
    db
      .select({
        id: sounds.id,
        slug: sounds.slug,
        categoryId: sounds.categoryId,
        name: sounds.name,
        description: sounds.description,
        icon: sounds.icon,
        blobUrl: sounds.blobUrl,
        blobPathname: sounds.blobPathname,
        mimeType: sounds.mimeType,
        fileSizeBytes: sounds.fileSizeBytes,
        loopMode: sounds.loopMode,
        minGapSec: sounds.minGapSec,
        maxGapSec: sounds.maxGapSec,
        defaultVolume: sounds.defaultVolume,
        sortOrder: sounds.sortOrder,
        isActive: sounds.isActive,
      })
      .from(sounds)
      .orderBy(asc(sounds.sortOrder), asc(sounds.name)),
  ]);

  const categoryById = new Map(categoryRows.map((c) => [c.id, c]));

  return soundRows.map((row) => {
    const category = categoryById.get(row.categoryId);
    return {
      ...row,
      categorySlug: category?.slug ?? "",
      categoryName: category?.name ?? "-",
    };
  });
}

export async function listAdminPresets(): Promise<AdminPresetRow[]> {
  const [presetRows, entryRows] = await Promise.all([
    db
      .select({
        id: presets.id,
        slug: presets.slug,
        name: presets.name,
        description: presets.description,
        moodTag: presets.moodTag,
        sortOrder: presets.sortOrder,
        isActive: presets.isActive,
      })
      .from(presets)
      .orderBy(asc(presets.sortOrder), asc(presets.name)),
    db
      .select({
        presetId: presetSounds.presetId,
        soundId: presetSounds.soundId,
        volume: presetSounds.volume,
      })
      .from(presetSounds),
  ]);

  const entriesByPreset = new Map<string, AdminPresetSoundEntry[]>();
  for (const row of entryRows) {
    const list = entriesByPreset.get(row.presetId) ?? [];
    list.push({ soundId: row.soundId, volume: row.volume });
    entriesByPreset.set(row.presetId, list);
  }

  return presetRows.map((row) => ({
    ...row,
    sounds: entriesByPreset.get(row.id) ?? [],
  }));
}

export async function getAdminStats(): Promise<AdminStats> {
  const [soundRows, presetRows, categoryRows] = await Promise.all([
    db.select({ isActive: sounds.isActive }).from(sounds),
    db.select({ isActive: presets.isActive }).from(presets),
    db.select({ id: categories.id }).from(categories),
  ]);

  return {
    totalSounds: soundRows.length,
    activeSounds: soundRows.filter((s) => s.isActive).length,
    totalPresets: presetRows.length,
    activePresets: presetRows.filter((p) => p.isActive).length,
    totalCategories: categoryRows.length,
  };
}
