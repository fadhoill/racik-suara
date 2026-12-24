import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const loopModeEnum = pgEnum("loop_mode", ["continuous", "interval"]);

export const categories = pgTable("categories", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  icon: text("icon").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const sounds = pgTable(
  "sounds",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    description: text("description").notNull(),
    icon: text("icon").notNull(),
    blobUrl: text("blob_url").notNull(),
    blobPathname: text("blob_pathname").notNull().unique(),
    mimeType: text("mime_type").notNull().default("audio/mpeg"),
    fileSizeBytes: integer("file_size_bytes").notNull(),
    loopMode: loopModeEnum("loop_mode").notNull().default("continuous"),
    minGapSec: real("min_gap_sec").notNull().default(0),
    maxGapSec: real("max_gap_sec").notNull().default(0),
    defaultVolume: integer("default_volume").notNull().default(50),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    check(
      "sounds_default_volume_range",
      sql`${t.defaultVolume} >= 0 AND ${t.defaultVolume} <= 100`,
    ),
  ],
);

export const presets = pgTable("presets", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  moodTag: text("mood_tag").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const presetSounds = pgTable(
  "preset_sounds",
  {
    presetId: uuid("preset_id")
      .notNull()
      .references(() => presets.id, { onDelete: "cascade" }),
    soundId: uuid("sound_id")
      .notNull()
      .references(() => sounds.id, { onDelete: "cascade" }),
    volume: integer("volume").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.presetId, t.soundId] }),
    check(
      "preset_sounds_volume_range",
      sql`${t.volume} >= 0 AND ${t.volume} <= 100`,
    ),
  ],
);
