import "dotenv/config";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { put } from "@vercel/blob";
import { eq } from "drizzle-orm";
import { db } from "../src/db";
import { categories, presets, presetSounds, sounds } from "../src/db/schema";

type CategorySeed = {
  slug: string;
  name: string;
  description: string;
  icon: string;
  sortOrder: number;
};

type SoundSeed = {
  slug: string;
  categorySlug: string;
  file: string; // relative to assets/
  name: string;
  description: string;
  icon: string;
  loopMode: "continuous" | "interval";
  minGapSec?: number;
  maxGapSec?: number;
  defaultVolume: number;
  sortOrder: number;
};

type PresetSeed = {
  slug: string;
  name: string;
  description: string;
  moodTag: string;
  sortOrder: number;
  sounds: Array<{ slug: string; volume: number }>;
};

const CATEGORIES: CategorySeed[] = [
  {
    slug: "rain_and_weather",
    name: "Hujan & Cuaca",
    description: "Rintik hujan, angin sejuk, dan guntur kejauhan.",
    icon: "cloud-rain",
    sortOrder: 1,
  },
  {
    slug: "nature_forest",
    name: "Alam & Hutan",
    description: "Aliran air, kicau burung, ombak, dan malam tropis.",
    icon: "trees",
    sortOrder: 2,
  },
  {
    slug: "indoor_cozy",
    name: "Ruang Dalam & Kafe",
    description: "Kehangatan perapian, kafe, perpustakaan, dan ruang kerja.",
    icon: "coffee",
    sortOrder: 3,
  },
  {
    slug: "cozy_music",
    name: "Musik Lo-Fi & Tekstur",
    description: "Melodi lembut, piano, singing bowl, dan tekstur piringan hitam.",
    icon: "music",
    sortOrder: 4,
  },
  {
    slug: "urban",
    name: "Suasana Kota",
    description: "Hiruk-pikuk jalanan, kereta api, dan bunyi khas perkotaan.",
    icon: "building-2",
    sortOrder: 5,
  },
];

const SOUNDS: SoundSeed[] = [
  // Hujan & Cuaca (8)
  {
    slug: "hujan_ringan",
    categorySlug: "rain_and_weather",
    file: "rain_and_weather/hujan_ringan.mp3",
    name: "Hujan Ringan",
    description: "Rintik halus yang menenangkan untuk fokus panjang.",
    icon: "cloud-drizzle",
    loopMode: "continuous",
    defaultVolume: 55,
    sortOrder: 1,
  },
  {
    slug: "hujan_deras",
    categorySlug: "rain_and_weather",
    file: "rain_and_weather/hujan_deras.mp3",
    name: "Hujan Deras",
    description: "Guyuran hujan lebat yang meredam kebisingan sekitar.",
    icon: "cloud-rain",
    loopMode: "continuous",
    defaultVolume: 50,
    sortOrder: 2,
  },
  {
    slug: "hujan_di_atap",
    categorySlug: "rain_and_weather",
    file: "rain_and_weather/hujan_di_atap.mp3",
    name: "Hujan di Atap",
    description: "Ketukan air hujan lembut di atas atap rumah.",
    icon: "home",
    loopMode: "continuous",
    defaultVolume: 60,
    sortOrder: 3,
  },
  {
    slug: "hujan_dijendela",
    categorySlug: "rain_and_weather",
    file: "rain_and_weather/hujan_dijendela.mp3",
    name: "Hujan di Jendela",
    description: "Tetesan hujan menerpa kaca jendela ruang hangat.",
    icon: "droplets",
    loopMode: "continuous",
    defaultVolume: 50,
    sortOrder: 4,
  },
  {
    slug: "air_netes_setelah_hujan",
    categorySlug: "rain_and_weather",
    file: "rain_and_weather/air_netes_setelah_hujan.mp3",
    name: "Tetesan Usai Hujan",
    description: "Sisa air menetes perlahan dari dedaunan dan talang.",
    icon: "droplet",
    loopMode: "continuous",
    defaultVolume: 40,
    sortOrder: 5,
  },
  {
    slug: "angin_dingin",
    categorySlug: "rain_and_weather",
    file: "rain_and_weather/angin_dingin.mp3",
    name: "Angin Dingin",
    description: "Hembusan angin sejuk di sela pepohonan.",
    icon: "wind",
    loopMode: "continuous",
    defaultVolume: 35,
    sortOrder: 6,
  },
  {
    slug: "angin_blizzard",
    categorySlug: "rain_and_weather",
    file: "rain_and_weather/angin_blizzard.mp3",
    name: "Angin Badai",
    description: "Deru angin kencang bernuansa pegunungan dingin.",
    icon: "tornado",
    loopMode: "continuous",
    defaultVolume: 30,
    sortOrder: 7,
  },
  {
    slug: "suara_guntur",
    categorySlug: "rain_and_weather",
    file: "rain_and_weather/suara_guntur.mp3",
    name: "Guntur Kejauhan",
    description: "Gemuruh petir lembut yang muncul sesekali.",
    icon: "cloud-lightning",
    loopMode: "interval",
    minGapSec: 12,
    maxGapSec: 28,
    defaultVolume: 35,
    sortOrder: 8,
  },

  // Alam & Hutan (9)
  {
    slug: "aliran_sungai",
    categorySlug: "nature_forest",
    file: "nature_forest/aliran_sungai.mp3",
    name: "Aliran Sungai",
    description: "Gemericik air sungai jernih mengalir di antara bebatuan.",
    icon: "waves",
    loopMode: "continuous",
    defaultVolume: 55,
    sortOrder: 1,
  },
  {
    slug: "air_terjun",
    categorySlug: "nature_forest",
    file: "nature_forest/air_terjun.mp3",
    name: "Air Terjun",
    description: "Deru air terjun alami layaknya white noise organik.",
    icon: "waves",
    loopMode: "continuous",
    defaultVolume: 45,
    sortOrder: 2,
  },
  {
    slug: "ombak_pantai",
    categorySlug: "nature_forest",
    file: "nature_forest/ombak_pantai.mp3",
    name: "Ombak Pantai",
    description: "Deburan ombak teratur yang menenangkan napas.",
    icon: "waves",
    loopMode: "continuous",
    defaultVolume: 50,
    sortOrder: 3,
  },
  {
    slug: "hutan_malam",
    categorySlug: "nature_forest",
    file: "nature_forest/hutan_malam.mp3",
    name: "Hutan Malam",
    description: "Atmosfer tenang rimba tropis saat malam hari.",
    icon: "moon-star",
    loopMode: "continuous",
    defaultVolume: 40,
    sortOrder: 4,
  },
  {
    slug: "jangkrik",
    categorySlug: "nature_forest",
    file: "nature_forest/jangkrik.mp3",
    name: "Jangkrik Malam",
    description: "Suara jangkrik klasik dari halaman belakang rumah.",
    icon: "bug",
    loopMode: "continuous",
    defaultVolume: 35,
    sortOrder: 5,
  },
  {
    slug: "tonggeret",
    categorySlug: "nature_forest",
    file: "nature_forest/tonggeret.mp3",
    name: "Tonggeret",
    description: "Dengung khas serangga hutan di sore hari.",
    icon: "trees",
    loopMode: "continuous",
    defaultVolume: 30,
    sortOrder: 6,
  },
  {
    slug: "kicau_burung_pagi",
    categorySlug: "nature_forest",
    file: "nature_forest/kicau_burung_pagi.mp3",
    name: "Kicau Burung Pagi",
    description: "Nyanyian burung segar menyambut matahari terbit.",
    icon: "bird",
    loopMode: "continuous",
    defaultVolume: 40,
    sortOrder: 7,
  },
  {
    slug: "kicau_burung_robin",
    categorySlug: "nature_forest",
    file: "nature_forest/kicau_burung_robin.mp3",
    name: "Burung Robin",
    description: "Cuitan burung robin merdu dari dahan tinggi.",
    icon: "bird",
    loopMode: "continuous",
    defaultVolume: 35,
    sortOrder: 8,
  },
  {
    slug: "burung_hutan_tropis",
    categorySlug: "nature_forest",
    file: "nature_forest/burung_hutan_tropis.mp3",
    name: "Hutan Tropis",
    description: "Paduan kicau burung liar di kanopi hutan rimbun.",
    icon: "leaf",
    loopMode: "continuous",
    defaultVolume: 40,
    sortOrder: 9,
  },

  // Ruang Dalam & Kafe (8)
  {
    slug: "api_unggun",
    categorySlug: "indoor_cozy",
    file: "indoor_cozy/api_unggun.mp3",
    name: "Api Unggun",
    description: "Gemeretak kayu terbakar hangat di ruang terbuka.",
    icon: "flame",
    loopMode: "continuous",
    defaultVolume: 55,
    sortOrder: 1,
  },
  {
    slug: "api_tungku",
    categorySlug: "indoor_cozy",
    file: "indoor_cozy/api_tungku.mp3",
    name: "Api Tungku",
    description: "Perapian dalam ruangan yang akrab dan nyaman.",
    icon: "flame",
    loopMode: "continuous",
    defaultVolume: 50,
    sortOrder: 2,
  },
  {
    slug: "cafe",
    categorySlug: "indoor_cozy",
    file: "indoor_cozy/cafe.mp3",
    name: "Suasana Kafe",
    description: "Obrolan pelan dan denting cangkir di kedai kopi.",
    icon: "coffee",
    loopMode: "continuous",
    defaultVolume: 50,
    sortOrder: 3,
  },
  {
    slug: "perpustakaan",
    categorySlug: "indoor_cozy",
    file: "indoor_cozy/perpustakaan.mp3",
    name: "Perpustakaan",
    description: "Keheningan ruang baca dengan gerak halus halaman.",
    icon: "book-open",
    loopMode: "continuous",
    defaultVolume: 45,
    sortOrder: 4,
  },
  {
    slug: "orang_lagi_ngetik",
    categorySlug: "indoor_cozy",
    file: "indoor_cozy/orang_lagi_ngetik.mp3",
    name: "Ritme Mengetik",
    description: "Suara ketikan produktif di meja kerja sebelah.",
    icon: "keyboard",
    loopMode: "continuous",
    defaultVolume: 30,
    sortOrder: 5,
  },
  {
    slug: "keyboard",
    categorySlug: "indoor_cozy",
    file: "indoor_cozy/keyboard.mp3",
    name: "Keyboard Mekanikal",
    description: "Klik tuts keyboard lembut yang memicu fokus kerja.",
    icon: "keyboard",
    loopMode: "continuous",
    defaultVolume: 30,
    sortOrder: 6,
  },
  {
    slug: "jam_berdetik_lambat",
    categorySlug: "indoor_cozy",
    file: "indoor_cozy/jam_berdetik_lambat.mp3",
    name: "Jam Dinding Lambat",
    description: "Detik tenang jam kayu yang ritmis dan hangat.",
    icon: "clock",
    loopMode: "continuous",
    defaultVolume: 25,
    sortOrder: 7,
  },
  {
    slug: "jam_berdetik_cepat",
    categorySlug: "indoor_cozy",
    file: "indoor_cozy/jam_berdetik_cepat.mp3",
    name: "Jam Meja Cepat",
    description: "Detak cepat untuk menjaga tempo sesi fokus singkat.",
    icon: "timer",
    loopMode: "continuous",
    defaultVolume: 25,
    sortOrder: 8,
  },

  // Musik Lo-Fi & Tekstur (7)
  {
    slug: "soft-piano-100-bpm",
    categorySlug: "cozy_music",
    file: "cozy_music/soft-piano-100-bpm.mp3",
    name: "Piano Lembut",
    description: "Progresi akor piano akustik santai bertempo 100 BPM.",
    icon: "piano",
    loopMode: "continuous",
    defaultVolume: 40,
    sortOrder: 1,
  },
  {
    slug: "instrumental-melody",
    categorySlug: "cozy_music",
    file: "cozy_music/instrumental-melody.mp3",
    name: "Melodi Instrumental",
    description: "Alunan instrumen lembut untuk menemani membaca.",
    icon: "music",
    loopMode: "continuous",
    defaultVolume: 35,
    sortOrder: 2,
  },
  {
    slug: "when-night-time-falls",
    categorySlug: "cozy_music",
    file: "cozy_music/when-night-time-falls.mp3",
    name: "Lagu Malam Tenang",
    description: "Nuansa melankolis hangat menjelang waktu istirahat.",
    icon: "moon",
    loopMode: "continuous",
    defaultVolume: 35,
    sortOrder: 3,
  },
  {
    slug: "synth-lead",
    categorySlug: "cozy_music",
    file: "cozy_music/synth-lead.mp3",
    name: "Synth Ambien",
    description: "Lapisan pad dan melodi synth lembut bernuansa ruang.",
    icon: "radio",
    loopMode: "continuous",
    defaultVolume: 30,
    sortOrder: 4,
  },
  {
    slug: "singing-bowl",
    categorySlug: "cozy_music",
    file: "cozy_music/singing-bowl.mp3",
    name: "Singing Bowl",
    description: "Resonansi mangkuk tibet yang menenangkan pikiran.",
    icon: "sparkles",
    loopMode: "continuous",
    defaultVolume: 30,
    sortOrder: 5,
  },
  {
    slug: "vinyl-crackle",
    categorySlug: "cozy_music",
    file: "cozy_music/vinyl-crackle.mp3",
    name: "Vinyl Crackle",
    description: "Tekstur gemerisik hangat khas piringan hitam.",
    icon: "disc-3",
    loopMode: "continuous",
    defaultVolume: 25,
    sortOrder: 6,
  },
  {
    slug: "vinyl-dust-0",
    categorySlug: "cozy_music",
    file: "cozy_music/vinyl-dust-0.mp3",
    name: "Debu Vinyl Halus",
    description: "Desis analog tipis untuk lapisan lo-fi autentik.",
    icon: "disc",
    loopMode: "continuous",
    defaultVolume: 20,
    sortOrder: 7,
  },

  // Suasana Kota (8)
  {
    slug: "jalanan_kota",
    categorySlug: "urban",
    file: "urban/jalanan_kota.mp3",
    name: "Jalanan Kota",
    description: "Denyut lalu lintas kota dari kejauhan.",
    icon: "building-2",
    loopMode: "continuous",
    defaultVolume: 40,
    sortOrder: 1,
  },
  {
    slug: "mobil_dijalanan",
    categorySlug: "urban",
    file: "urban/mobil_dijalanan.mp3",
    name: "Arus Kendaraan",
    description: "Desir ban mobil melaju di aspal jalan raya.",
    icon: "car",
    loopMode: "continuous",
    defaultVolume: 35,
    sortOrder: 2,
  },
  {
    slug: "kereta_api_lewat",
    categorySlug: "urban",
    file: "urban/kereta_api_lewat.mp3",
    name: "Kereta Melintas",
    description: "Irama roda kereta api melewati jalur rel.",
    icon: "train-front",
    loopMode: "interval",
    minGapSec: 18,
    maxGapSec: 40,
    defaultVolume: 30,
    sortOrder: 3,
  },
  {
    slug: "klakson_kereta_api",
    categorySlug: "urban",
    file: "urban/klakson_kereta_api.mp3",
    name: "Klakson Kereta",
    description: "Sinyal klakson kereta dari kejauhan sesekali.",
    icon: "train-front",
    loopMode: "interval",
    minGapSec: 25,
    maxGapSec: 50,
    defaultVolume: 20,
    sortOrder: 4,
  },
  {
    slug: "pengumuman_bel_stasiun_kereta_indonesia",
    categorySlug: "urban",
    file: "urban/pengumuman_bel_stasiun_kereta_indonesia.mp3",
    name: "Bel Stasiun Indonesia",
    description: "Melodi bel khas pengumuman stasiun kereta Nusantara.",
    icon: "bell",
    loopMode: "interval",
    minGapSec: 30,
    maxGapSec: 60,
    defaultVolume: 25,
    sortOrder: 5,
  },
  {
    slug: "klakson_mobil",
    categorySlug: "urban",
    file: "urban/klakson_mobil.mp3",
    name: "Klakson Mobil",
    description: "Bunyi klakson tunggal pelan di persimpangan kota.",
    icon: "volume-2",
    loopMode: "interval",
    minGapSec: 16,
    maxGapSec: 36,
    defaultVolume: 15,
    sortOrder: 6,
  },
  {
    slug: "double_klakson_mobil",
    categorySlug: "urban",
    file: "urban/double_klakson_mobil.mp3",
    name: "Klakson Mobil Ganda",
    description: "Dua ketukan klakson singkat khas jalanan sore.",
    icon: "volume-2",
    loopMode: "interval",
    minGapSec: 20,
    maxGapSec: 45,
    defaultVolume: 15,
    sortOrder: 7,
  },
  {
    slug: "bus_telolet",
    categorySlug: "urban",
    file: "urban/bus_telolet.mp3",
    name: "Bus Telolet",
    description: "Aksen ikonik klakson bus jalanan yang muncul jarang.",
    icon: "bus",
    loopMode: "interval",
    minGapSec: 35,
    maxGapSec: 70,
    defaultVolume: 20,
    sortOrder: 8,
  },
];

const PRESETS: PresetSeed[] = [
  {
    slug: "hujan-di-teras-kayu",
    name: "Hujan di Teras Kayu",
    description: "Duduk santai mendengarkan hujan di atap ditemani jangkrik malam.",
    moodTag: "Relaks",
    sortOrder: 1,
    sounds: [
      { slug: "hujan_di_atap", volume: 65 },
      { slug: "air_netes_setelah_hujan", volume: 35 },
      { slug: "jangkrik", volume: 25 },
      { slug: "angin_dingin", volume: 20 },
    ],
  },
  {
    slug: "fokus-kafe-malam",
    name: "Fokus Kafe Malam",
    description: "Kedai kopi hangat dengan hujan di jendela dan denting piano lembut.",
    moodTag: "Fokus",
    sortOrder: 2,
    sounds: [
      { slug: "cafe", volume: 55 },
      { slug: "hujan_dijendela", volume: 40 },
      { slug: "vinyl-crackle", volume: 25 },
      { slug: "soft-piano-100-bpm", volume: 35 },
    ],
  },
  {
    slug: "api-unggun-dan-jangkrik",
    name: "Api Unggun & Jangkrik",
    description: "Kehangatan perapian malam di tengah ketenangan hutan.",
    moodTag: "Hangat",
    sortOrder: 3,
    sounds: [
      { slug: "api_unggun", volume: 65 },
      { slug: "jangkrik", volume: 40 },
      { slug: "hutan_malam", volume: 25 },
      { slug: "angin_dingin", volume: 15 },
    ],
  },
  {
    slug: "ruang-baca-tenang",
    name: "Ruang Baca Tenang",
    description: "Suasana perpustakaan sunyi dengan jam dinding dan hujan rintik.",
    moodTag: "Fokus",
    sortOrder: 4,
    sounds: [
      { slug: "perpustakaan", volume: 45 },
      { slug: "jam_berdetik_lambat", volume: 20 },
      { slug: "hujan_ringan", volume: 35 },
      { slug: "orang_lagi_ngetik", volume: 25 },
    ],
  },
  {
    slug: "tepi-sungai-pagi",
    name: "Tepi Sungai Pagi",
    description: "Aliran sungai jernih berpadu kicau burung segar di pagi hari.",
    moodTag: "Segar",
    sortOrder: 5,
    sounds: [
      { slug: "aliran_sungai", volume: 60 },
      { slug: "kicau_burung_pagi", volume: 35 },
      { slug: "kicau_burung_robin", volume: 25 },
    ],
  },
  {
    slug: "malam-kota-dari-jendela",
    name: "Malam Kota dari Jendela",
    description: "Kota hujan dari lantai atas dengan alunan malam dan kereta lewat.",
    moodTag: "Tidur",
    sortOrder: 6,
    sounds: [
      { slug: "jalanan_kota", volume: 35 },
      { slug: "hujan_dijendela", volume: 50 },
      { slug: "when-night-time-falls", volume: 30 },
      { slug: "kereta_api_lewat", volume: 15 },
    ],
  },
  {
    slug: "stasiun-hujan-deras",
    name: "Stasiun Hujan Deras",
    description:
      "Hujan deras mengguyur peron stasiun, diselingi guntur, bel stasiun khas Indonesia, dan klakson kereta.",
    moodTag: "Hujan",
    sortOrder: 7,
    sounds: [
      { slug: "hujan_deras", volume: 60 },
      { slug: "suara_guntur", volume: 40 },
      { slug: "pengumuman_bel_stasiun_kereta_indonesia", volume: 35 },
      { slug: "klakson_kereta_api", volume: 30 },
      { slug: "kereta_api_lewat", volume: 25 },
    ],
  },
  {
    slug: "rimba-hujan-tropis",
    name: "Rimba Hujan Tropis",
    description:
      "Hutan tropis basah saat hujan turun, diiringi aliran sungai dan dengung serangga sore.",
    moodTag: "Alam",
    sortOrder: 8,
    sounds: [
      { slug: "hutan_malam", volume: 45 },
      { slug: "hujan_deras", volume: 45 },
      { slug: "aliran_sungai", volume: 35 },
      { slug: "burung_hutan_tropis", volume: 30 },
      { slug: "tonggeret", volume: 20 },
    ],
  },
  {
    slug: "kerja-malam-lofi",
    name: "Kerja Malam Lo-Fi",
    description:
      "Meja kerja malam dengan ketikan ritmis, piano lembut, dan tekstur piringan hitam.",
    moodTag: "Fokus",
    sortOrder: 9,
    sounds: [
      { slug: "soft-piano-100-bpm", volume: 35 },
      { slug: "keyboard", volume: 30 },
      { slug: "vinyl-crackle", volume: 25 },
      { slug: "hujan_ringan", volume: 25 },
      { slug: "jam_berdetik_lambat", volume: 15 },
    ],
  },
];

async function withRetry<T>(
  label: string,
  fn: () => Promise<T>,
  attempts = 4,
): Promise<T> {
  let lastError: unknown;
  for (let i = 1; i <= attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (i === attempts) break;
      const delayMs = 800 * Math.pow(2, i - 1);
      console.warn(`  Retry ${i}/${attempts - 1} for ${label} in ${delayMs}ms...`);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

const skipUpload = process.argv.includes("--skip-upload");
const forceUpload = process.argv.includes("--force-upload");
const assetsRoot = path.join(process.cwd(), "assets");

async function main() {
  if (!skipUpload && !process.env.BLOB_READ_WRITE_TOKEN) {
    throw new Error("BLOB_READ_WRITE_TOKEN is not set (or pass --skip-upload)");
  }

  console.log(`Seeding ${CATEGORIES.length} categories...`);
  const categoryIdBySlug = new Map<string, string>();
  for (const cat of CATEGORIES) {
    const [row] = await withRetry(`category:${cat.slug}`, () =>
      db
        .insert(categories)
        .values(cat)
        .onConflictDoUpdate({
          target: categories.slug,
          set: {
            name: cat.name,
            description: cat.description,
            icon: cat.icon,
            sortOrder: cat.sortOrder,
          },
        })
        .returning({ id: categories.id, slug: categories.slug }),
    );
    categoryIdBySlug.set(row.slug, row.id);
  }

  const existingSounds = await withRetry("list-existing-sounds", () =>
    db
      .select({
        slug: sounds.slug,
        blobUrl: sounds.blobUrl,
        blobPathname: sounds.blobPathname,
        fileSizeBytes: sounds.fileSizeBytes,
      })
      .from(sounds),
  );
  const existingBySlug = new Map(existingSounds.map((s) => [s.slug, s]));

  console.log(
    `Seeding ${SOUNDS.length} sounds (${skipUpload ? "skip upload" : forceUpload ? "force uploading all" : "resuming uploads to Vercel Blob"})...`,
  );
  const soundIdBySlug = new Map<string, string>();
  for (const [idx, sound] of SOUNDS.entries()) {
    const categoryId = categoryIdBySlug.get(sound.categorySlug);
    if (!categoryId) {
      throw new Error(`Missing category for sound ${sound.slug}: ${sound.categorySlug}`);
    }

    const filePath = path.join(assetsRoot, sound.file);
    const fileInfo = await stat(filePath);
    const blobPathname = `audio/${sound.file}`;
    const existing = existingBySlug.get(sound.slug);
    // Version query param lets the browser treat the blob URL as immutable
    // (long Cache-Control) while still busting the cache when a file changes.
    const fileVersion = `${fileInfo.size.toString(36)}-${Math.floor(
      fileInfo.mtimeMs,
    ).toString(36)}`;
    const versionedUrl = (url: string) =>
      `${url.split("?")[0]}?v=${fileVersion}`;

    let blobUrl: string;
    const canReuse =
      existing &&
      existing.blobPathname === blobPathname &&
      existing.fileSizeBytes === fileInfo.size &&
      existing.blobUrl === versionedUrl(existing.blobUrl) &&
      !forceUpload;

    if (skipUpload) {
      if (!existing) {
        throw new Error(
          `Cannot use --skip-upload because sound "${sound.slug}" has no existing blobUrl in DB.`,
        );
      }
      blobUrl = existing.blobUrl;
    } else if (canReuse) {
      blobUrl = existing.blobUrl;
      console.log(`  [${idx + 1}/${SOUNDS.length}] Skipped (already seeded) ${blobPathname}`);
    } else {
      const buffer = await readFile(filePath);
      const uploaded = await withRetry(`upload:${blobPathname}`, () =>
        put(blobPathname, buffer, {
          access: "public",
          contentType: "audio/mpeg",
          addRandomSuffix: false,
          allowOverwrite: true,
          cacheControlMaxAge: 31536000,
          multipart: fileInfo.size > 4_000_000,
        }),
      );
      blobUrl = versionedUrl(uploaded.url);
      console.log(`  [${idx + 1}/${SOUNDS.length}] Uploaded ${blobPathname} (${fileInfo.size} B)`);
    }

    const [row] = await withRetry(`sound:${sound.slug}`, () =>
      db
        .insert(sounds)
        .values({
          slug: sound.slug,
          categoryId,
          name: sound.name,
          description: sound.description,
          icon: sound.icon,
          blobUrl,
          blobPathname,
          mimeType: "audio/mpeg",
          fileSizeBytes: fileInfo.size,
          loopMode: sound.loopMode,
          minGapSec: sound.minGapSec ?? 0,
          maxGapSec: sound.maxGapSec ?? 0,
          defaultVolume: sound.defaultVolume,
          sortOrder: sound.sortOrder,
          isActive: true,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: sounds.slug,
          set: {
            categoryId,
            name: sound.name,
            description: sound.description,
            icon: sound.icon,
            blobUrl,
            blobPathname,
            mimeType: "audio/mpeg",
            fileSizeBytes: fileInfo.size,
            loopMode: sound.loopMode,
            minGapSec: sound.minGapSec ?? 0,
            maxGapSec: sound.maxGapSec ?? 0,
            defaultVolume: sound.defaultVolume,
            sortOrder: sound.sortOrder,
            isActive: true,
            updatedAt: new Date(),
          },
        })
        .returning({ id: sounds.id, slug: sounds.slug }),
    );

    soundIdBySlug.set(row.slug, row.id);
  }

  console.log(`Seeding ${PRESETS.length} presets...`);
  for (const preset of PRESETS) {
    const [row] = await db
      .insert(presets)
      .values({
        slug: preset.slug,
        name: preset.name,
        description: preset.description,
        moodTag: preset.moodTag,
        sortOrder: preset.sortOrder,
        isActive: true,
      })
      .onConflictDoUpdate({
        target: presets.slug,
        set: {
          name: preset.name,
          description: preset.description,
          moodTag: preset.moodTag,
          sortOrder: preset.sortOrder,
          isActive: true,
        },
      })
      .returning({ id: presets.id });

    await db.delete(presetSounds).where(eq(presetSounds.presetId, row.id));

    const entries = preset.sounds.map((entry) => {
      const soundId = soundIdBySlug.get(entry.slug);
      if (!soundId) {
        throw new Error(`Preset "${preset.slug}" references unknown sound "${entry.slug}"`);
      }
      return {
        presetId: row.id,
        soundId,
        volume: entry.volume,
      };
    });

    await db.insert(presetSounds).values(entries);
    console.log(`  Preset "${preset.name}" -> ${entries.length} sounds`);
  }

  console.log("Seed completed successfully.");
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
