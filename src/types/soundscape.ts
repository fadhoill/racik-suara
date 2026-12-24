export type LoopMode = "continuous" | "interval";

export type TrackLoadStatus = "idle" | "loading" | "ready" | "error";

export interface CategoryDTO {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  sortOrder: number;
}

export interface SoundDTO {
  id: string;
  slug: string;
  categoryId: string;
  categorySlug: string;
  name: string;
  description: string;
  icon: string;
  blobUrl: string;
  mimeType: string;
  fileSizeBytes: number;
  loopMode: LoopMode;
  minGapSec: number;
  maxGapSec: number;
  defaultVolume: number;
  sortOrder: number;
}

export interface PresetSoundEntryDTO {
  soundId: string;
  volume: number;
}

export interface PresetDTO {
  id: string;
  slug: string;
  name: string;
  description: string;
  moodTag: string;
  sortOrder: number;
  sounds: PresetSoundEntryDTO[];
}

export interface CatalogDTO {
  categories: CategoryDTO[];
  sounds: SoundDTO[];
  presets: PresetDTO[];
}

export interface TimelineClip {
  id: string; // instance id, unik per clip (bukan sound id)
  soundId: string;
  startSec: number; // posisi awal di timeline
  durationSec: number; // panjang clip di timeline
  offsetSec: number; // offset ke dalam konten audio (hasil cut/trim)
  volume: number; // 0..100
  muted: boolean;
  loop: boolean; // true = ulangi konten sampai durationSec habis
}

export interface SoundLoadInfo {
  status: TrackLoadStatus;
  errorMessage?: string;
}

export type ExportStage =
  | "idle"
  | "fetching"
  | "rendering"
  | "encoding"
  | "done"
  | "error";
