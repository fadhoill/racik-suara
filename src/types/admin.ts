import type { LoopMode } from "@/types/soundscape";

export interface AdminCategoryOption {
  id: string;
  slug: string;
  name: string;
}

export interface AdminSoundRow {
  id: string;
  slug: string;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  name: string;
  description: string;
  icon: string;
  blobUrl: string;
  blobPathname: string;
  mimeType: string;
  fileSizeBytes: number;
  loopMode: LoopMode;
  minGapSec: number;
  maxGapSec: number;
  defaultVolume: number;
  sortOrder: number;
  isActive: boolean;
}

export interface AdminPresetSoundEntry {
  soundId: string;
  volume: number;
}

export interface AdminPresetRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  moodTag: string;
  sortOrder: number;
  isActive: boolean;
  sounds: AdminPresetSoundEntry[];
}

export interface AdminStats {
  totalSounds: number;
  activeSounds: number;
  totalPresets: number;
  activePresets: number;
  totalCategories: number;
}

export type AdminActionStatus = "idle" | "success" | "error";

export interface AdminActionState {
  status: AdminActionStatus;
  message?: string;
}

export const INITIAL_ADMIN_ACTION_STATE: AdminActionState = { status: "idle" };
