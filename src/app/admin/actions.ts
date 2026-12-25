"use server";

import { del } from "@vercel/blob";
import { eq, inArray, ne, and } from "drizzle-orm";
import { updateTag } from "next/cache";
import { db } from "@/db";
import { categories, presets, presetSounds, sounds } from "@/db/schema";
import { requireAdminSession } from "@/lib/admin-auth";
import type { AdminActionState, AdminPresetSoundEntry } from "@/types/admin";

const CATALOG_CACHE_TAG = "catalog";

function fail(message: string): AdminActionState {
  return { status: "error", message };
}

function ok(message: string): AdminActionState {
  return { status: "success", message };
}

function getText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function getNumber(formData: FormData, key: string): number | null {
  const raw = getText(formData, key);
  if (raw === "") return null;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return null;
  return parsed;
}

function getBool(formData: FormData, key: string): boolean {
  const raw = formData.get(key);
  return raw === "on" || raw === "true" || raw === "1";
}

function isValidSlug(slug: string): boolean {
  return /^[a-z0-9][a-z0-9_-]{1,79}$/.test(slug);
}

function isAudioMimeType(mimeType: string): boolean {
  return mimeType.toLowerCase().startsWith("audio/");
}

interface SoundInput {
  slug: string;
  categoryId: string;
  name: string;
  description: string;
  icon: string;
  loopMode: "continuous" | "interval";
  minGapSec: number;
  maxGapSec: number;
  defaultVolume: number;
  sortOrder: number;
  isActive: boolean;
}

function parseSoundInput(
  formData: FormData,
): { value: SoundInput } | { error: string } {
  const slug = getText(formData, "slug").toLowerCase();
  if (!isValidSlug(slug)) {
    return {
      error:
        "Slug wajib 2-80 karakter, lowercase, hanya huruf, angka, '-' atau '_'.",
    };
  }

  const name = getText(formData, "name");
  if (name.length < 2 || name.length > 80) {
    return { error: "Nama suara wajib 2-80 karakter." };
  }

  const description = getText(formData, "description");
  if (description.length < 1 || description.length > 400) {
    return { error: "Deskripsi wajib 1-400 karakter." };
  }

  const icon = getText(formData, "icon") || "music";
  if (icon.length > 40) {
    return { error: "Nama ikon maksimal 40 karakter." };
  }

  const categoryId = getText(formData, "categoryId");
  if (!categoryId) {
    return { error: "Kategori wajib dipilih." };
  }

  const loopModeRaw = getText(formData, "loopMode");
  if (loopModeRaw !== "continuous" && loopModeRaw !== "interval") {
    return { error: "Mode loop tidak valid." };
  }

  const minGapSec = getNumber(formData, "minGapSec") ?? 0;
  const maxGapSec = getNumber(formData, "maxGapSec") ?? 0;
  if (minGapSec < 0 || maxGapSec < 0 || minGapSec > 600 || maxGapSec > 600) {
    return { error: "Gap antar pemutaran harus 0-600 detik." };
  }
  if (maxGapSec < minGapSec) {
    return { error: "Gap maksimum tidak boleh lebih kecil dari gap minimum." };
  }

  const defaultVolume = getNumber(formData, "defaultVolume");
  if (
    defaultVolume === null ||
    !Number.isInteger(defaultVolume) ||
    defaultVolume < 0 ||
    defaultVolume > 100
  ) {
    return { error: "Volume default wajib bilangan bulat 0-100." };
  }

  const sortOrder = getNumber(formData, "sortOrder") ?? 0;
  if (!Number.isInteger(sortOrder) || sortOrder < -1000 || sortOrder > 100000) {
    return { error: "Urutan wajib bilangan bulat antara -1000 dan 100000." };
  }

  return {
    value: {
      slug,
      categoryId,
      name,
      description,
      icon,
      loopMode: loopModeRaw,
      minGapSec,
      maxGapSec,
      defaultVolume,
      sortOrder,
      isActive: getBool(formData, "isActive"),
    },
  };
}

interface BlobInput {
  blobUrl: string;
  blobPathname: string;
  mimeType: string;
  fileSizeBytes: number;
}

function parseBlobInput(
  formData: FormData,
  required: boolean,
): { value: BlobInput | null } | { error: string } {
  const blobUrl = getText(formData, "blobUrl");
  const blobPathname = getText(formData, "blobPathname");
  const mimeType = getText(formData, "mimeType") || "audio/mpeg";
  const fileSizeBytes = getNumber(formData, "fileSizeBytes") ?? 0;

  if (!blobUrl && !blobPathname) {
    if (required) {
      return { error: "File audio wajib diunggah untuk suara baru." };
    }
    return { value: null };
  }

  if (!blobUrl.startsWith("https://") || !blobUrl.includes(".blob.")) {
    return { error: "URL blob audio tidak valid. Unggah ulang file audio." };
  }
  if (!blobPathname.startsWith("audio/")) {
    return { error: "Pathname blob harus berada di folder audio/." };
  }
  if (!isAudioMimeType(mimeType)) {
    return { error: "Tipe file harus audio." };
  }
  if (!Number.isInteger(fileSizeBytes) || fileSizeBytes <= 0) {
    return { error: "Ukuran file audio tidak valid." };
  }

  return { value: { blobUrl, blobPathname, mimeType, fileSizeBytes } };
}

async function deleteBlobSafely(blobPathname: string) {
  try {
    await del(blobPathname);
  } catch (error) {
    console.error(`Gagal menghapus blob ${blobPathname}:`, error);
  }
}

export async function createSoundAction(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  await requireAdminSession();

  const parsed = parseSoundInput(formData);
  if ("error" in parsed) return fail(parsed.error);
  const value = parsed.value;

  const blob = parseBlobInput(formData, true);
  if ("error" in blob) return fail(blob.error);
  const blobValue = blob.value;
  if (!blobValue) return fail("File audio wajib diunggah untuk suara baru.");

  const [category] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.id, value.categoryId));
  if (!category) return fail("Kategori tidak ditemukan.");

  const [dupSlug] = await db
    .select({ id: sounds.id })
    .from(sounds)
    .where(eq(sounds.slug, value.slug));
  if (dupSlug) return fail(`Slug "${value.slug}" sudah dipakai suara lain.`);

  const [dupPath] = await db
    .select({ id: sounds.id })
    .from(sounds)
    .where(eq(sounds.blobPathname, blobValue.blobPathname));
  if (dupPath) {
    return fail("File blob sudah terhubung ke suara lain. Unggah ulang file audio.");
  }

  try {
    await db.insert(sounds).values({
      ...value,
      ...blobValue,
      updatedAt: new Date(),
    });
  } catch (error) {
    console.error("createSoundAction gagal:", error);
    await deleteBlobSafely(blobValue.blobPathname);
    return fail("Gagal menyimpan suara. Cek kembali data lalu coba lagi.");
  }

  updateTag(CATALOG_CACHE_TAG);
  return ok(`Suara "${value.name}" ditambahkan.`);
}

export async function updateSoundAction(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  await requireAdminSession();

  const id = getText(formData, "id");
  if (!id) return fail("ID suara tidak valid.");

  const [existing] = await db
    .select({
      id: sounds.id,
      blobPathname: sounds.blobPathname,
    })
    .from(sounds)
    .where(eq(sounds.id, id));
  if (!existing) return fail("Suara tidak ditemukan.");

  const parsed = parseSoundInput(formData);
  if ("error" in parsed) return fail(parsed.error);
  const value = parsed.value;

  const blob = parseBlobInput(formData, false);
  if ("error" in blob) return fail(blob.error);
  const blobValue = blob.value;

  const [category] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.id, value.categoryId));
  if (!category) return fail("Kategori tidak ditemukan.");

  const [dupSlug] = await db
    .select({ id: sounds.id })
    .from(sounds)
    .where(and(eq(sounds.slug, value.slug), ne(sounds.id, id)));
  if (dupSlug) return fail(`Slug "${value.slug}" sudah dipakai suara lain.`);

  if (blobValue) {
    const [dupPath] = await db
      .select({ id: sounds.id })
      .from(sounds)
      .where(eq(sounds.blobPathname, blobValue.blobPathname));
    if (dupPath && dupPath.id !== id) {
      return fail("File blob sudah terhubung ke suara lain. Unggah ulang file audio.");
    }
  }

  try {
    await db
      .update(sounds)
      .set({
        ...value,
        ...(blobValue ?? {}),
        updatedAt: new Date(),
      })
      .where(eq(sounds.id, id));
  } catch (error) {
    console.error("updateSoundAction gagal:", error);
    if (blobValue) await deleteBlobSafely(blobValue.blobPathname);
    return fail("Gagal memperbarui suara. Cek kembali data lalu coba lagi.");
  }

  if (blobValue && blobValue.blobPathname !== existing.blobPathname) {
    await deleteBlobSafely(existing.blobPathname);
  }

  updateTag(CATALOG_CACHE_TAG);
  return ok(`Suara "${value.name}" diperbarui.`);
}

export async function deleteSoundAction(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  await requireAdminSession();

  const id = getText(formData, "id");
  if (!id) return fail("ID suara tidak valid.");

  const [existing] = await db
    .select({
      id: sounds.id,
      name: sounds.name,
      blobPathname: sounds.blobPathname,
    })
    .from(sounds)
    .where(eq(sounds.id, id));
  if (!existing) return fail("Suara tidak ditemukan.");

  try {
    await db.delete(sounds).where(eq(sounds.id, id));
  } catch (error) {
    console.error("deleteSoundAction gagal:", error);
    return fail("Gagal menghapus suara. Coba lagi.");
  }

  await deleteBlobSafely(existing.blobPathname);
  updateTag(CATALOG_CACHE_TAG);
  return ok(`Suara "${existing.name}" dihapus.`);
}

export async function toggleSoundActiveAction(formData: FormData): Promise<void> {
  await requireAdminSession();

  const id = getText(formData, "id");
  if (!id) return;

  await db
    .update(sounds)
    .set({ isActive: getBool(formData, "next"), updatedAt: new Date() })
    .where(eq(sounds.id, id));

  updateTag(CATALOG_CACHE_TAG);
}

interface PresetInput {
  slug: string;
  name: string;
  description: string;
  moodTag: string;
  sortOrder: number;
  isActive: boolean;
}

function parsePresetInput(
  formData: FormData,
): { value: PresetInput } | { error: string } {
  const slug = getText(formData, "slug").toLowerCase();
  if (!isValidSlug(slug)) {
    return {
      error:
        "Slug wajib 2-80 karakter, lowercase, hanya huruf, angka, '-' atau '_'.",
    };
  }

  const name = getText(formData, "name");
  if (name.length < 2 || name.length > 80) {
    return { error: "Nama preset wajib 2-80 karakter." };
  }

  const description = getText(formData, "description");
  if (description.length < 1 || description.length > 400) {
    return { error: "Deskripsi wajib 1-400 karakter." };
  }

  const moodTag = getText(formData, "moodTag");
  if (moodTag.length < 1 || moodTag.length > 40) {
    return { error: "Tag suasana wajib 1-40 karakter." };
  }

  const sortOrder = getNumber(formData, "sortOrder") ?? 0;
  if (!Number.isInteger(sortOrder) || sortOrder < -1000 || sortOrder > 100000) {
    return { error: "Urutan wajib bilangan bulat antara -1000 dan 100000." };
  }

  return {
    value: {
      slug,
      name,
      description,
      moodTag,
      sortOrder,
      isActive: getBool(formData, "isActive"),
    },
  };
}

async function parsePresetEntries(
  formData: FormData,
): Promise<{ value: AdminPresetSoundEntry[] } | { error: string }> {
  const raw = getText(formData, "entries");
  if (!raw) return { error: "Preset wajib punya minimal satu suara." };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { error: "Format daftar suara preset tidak valid." };
  }
  if (!Array.isArray(parsed)) {
    return { error: "Format daftar suara preset tidak valid." };
  }
  if (parsed.length === 0) {
    return { error: "Preset wajib punya minimal satu suara." };
  }
  if (parsed.length > 50) {
    return { error: "Preset maksimal berisi 50 suara." };
  }

  const entries: AdminPresetSoundEntry[] = [];
  const seen = new Set<string>();
  for (const item of parsed) {
    if (typeof item !== "object" || item === null) {
      return { error: "Entri suara preset tidak valid." };
    }
    const { soundId, volume } = item as Record<string, unknown>;
    if (typeof soundId !== "string" || !soundId) {
      return { error: "Entri suara preset tidak valid." };
    }
    if (
      typeof volume !== "number" ||
      !Number.isInteger(volume) ||
      volume < 0 ||
      volume > 100
    ) {
      return { error: "Volume entri preset wajib bilangan bulat 0-100." };
    }
    if (seen.has(soundId)) {
      return { error: "Suara yang sama tidak boleh dipilih dua kali." };
    }
    seen.add(soundId);
    entries.push({ soundId, volume });
  }

  const ids = entries.map((e) => e.soundId);
  const found = await db
    .select({ id: sounds.id })
    .from(sounds)
    .where(inArray(sounds.id, ids));
  if (found.length !== ids.length) {
    return { error: "Ada suara preset yang tidak ditemukan di database." };
  }

  return { value: entries };
}

export async function createPresetAction(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  await requireAdminSession();

  const parsed = parsePresetInput(formData);
  if ("error" in parsed) return fail(parsed.error);
  const value = parsed.value;

  const entries = await parsePresetEntries(formData);
  if ("error" in entries) return fail(entries.error);

  const [dupSlug] = await db
    .select({ id: presets.id })
    .from(presets)
    .where(eq(presets.slug, value.slug));
  if (dupSlug) return fail(`Slug "${value.slug}" sudah dipakai preset lain.`);

  let presetId: string;
  try {
    const [inserted] = await db
      .insert(presets)
      .values(value)
      .returning({ id: presets.id });
    presetId = inserted.id;
  } catch (error) {
    console.error("createPresetAction insert preset gagal:", error);
    return fail("Gagal menyimpan preset. Coba lagi.");
  }

  try {
    await db.insert(presetSounds).values(
      entries.value.map((entry) => ({
        presetId,
        soundId: entry.soundId,
        volume: entry.volume,
      })),
    );
  } catch (error) {
    console.error("createPresetAction insert entries gagal:", error);
    await db.delete(presets).where(eq(presets.id, presetId));
    return fail("Gagal menyimpan daftar suara preset. Coba lagi.");
  }

  updateTag(CATALOG_CACHE_TAG);
  return ok(`Preset "${value.name}" ditambahkan.`);
}

export async function updatePresetAction(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  await requireAdminSession();

  const id = getText(formData, "id");
  if (!id) return fail("ID preset tidak valid.");

  const [existing] = await db
    .select({ id: presets.id })
    .from(presets)
    .where(eq(presets.id, id));
  if (!existing) return fail("Preset tidak ditemukan.");

  const parsed = parsePresetInput(formData);
  if ("error" in parsed) return fail(parsed.error);
  const value = parsed.value;

  const entries = await parsePresetEntries(formData);
  if ("error" in entries) return fail(entries.error);

  const [dupSlug] = await db
    .select({ id: presets.id })
    .from(presets)
    .where(and(eq(presets.slug, value.slug), ne(presets.id, id)));
  if (dupSlug) return fail(`Slug "${value.slug}" sudah dipakai preset lain.`);

  try {
    await db.update(presets).set(value).where(eq(presets.id, id));
    await db.delete(presetSounds).where(eq(presetSounds.presetId, id));
    await db.insert(presetSounds).values(
      entries.value.map((entry) => ({
        presetId: id,
        soundId: entry.soundId,
        volume: entry.volume,
      })),
    );
  } catch (error) {
    console.error("updatePresetAction gagal:", error);
    return fail("Gagal memperbarui preset. Coba lagi.");
  }

  updateTag(CATALOG_CACHE_TAG);
  return ok(`Preset "${value.name}" diperbarui.`);
}

export async function deletePresetAction(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  await requireAdminSession();

  const id = getText(formData, "id");
  if (!id) return fail("ID preset tidak valid.");

  const [existing] = await db
    .select({ id: presets.id, name: presets.name })
    .from(presets)
    .where(eq(presets.id, id));
  if (!existing) return fail("Preset tidak ditemukan.");

  try {
    await db.delete(presets).where(eq(presets.id, id));
  } catch (error) {
    console.error("deletePresetAction gagal:", error);
    return fail("Gagal menghapus preset. Coba lagi.");
  }

  updateTag(CATALOG_CACHE_TAG);
  return ok(`Preset "${existing.name}" dihapus.`);
}

export async function togglePresetActiveAction(formData: FormData): Promise<void> {
  await requireAdminSession();

  const id = getText(formData, "id");
  if (!id) return;

  await db
    .update(presets)
    .set({ isActive: getBool(formData, "next") })
    .where(eq(presets.id, id));

  updateTag(CATALOG_CACHE_TAG);
}


