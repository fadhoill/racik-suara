"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react";
import { upload } from "@vercel/blob/client";
import { Loader2, Save, Upload, X } from "lucide-react";
import { createSoundAction, updateSoundAction } from "@/app/admin/actions";
import { SOUND_ICON_NAMES } from "@/lib/icon-map";
import {
  INITIAL_ADMIN_ACTION_STATE,
  type AdminCategoryOption,
  type AdminSoundRow,
} from "@/types/admin";

const ACCEPTED_AUDIO_EXT = /\.(mp3|wav|ogg|m4a|aac|flac|webm)$/i;
const MAX_AUDIO_BYTES = 100 * 1024 * 1024;

const inputClass =
  "w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20";
const labelClass = "block text-xs font-medium text-muted-ink";

interface SoundFormPanelProps {
  mode: "create" | "update";
  categories: AdminCategoryOption[];
  sound?: AdminSoundRow;
  onDone: (message: string) => void;
  onCancel: () => void;
}

export function SoundFormPanel({
  mode,
  categories,
  sound,
  onDone,
  onCancel,
}: SoundFormPanelProps) {
  const [state, formAction, pending] = useActionState(
    mode === "create" ? createSoundAction : updateSoundAction,
    INITIAL_ADMIN_ACTION_STATE,
  );
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const handledState = useRef<typeof state | null>(null);

  useEffect(() => {
    if (state.status === "success" && handledState.current !== state) {
      handledState.current = state;
      onDone(state.message ?? "Tersimpan.");
    }
  }, [state, onDone]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError(null);

    const form = event.currentTarget;
    const formData = new FormData(form);
    const fileInput = form.elements.namedItem(
      "audioFile",
    ) as HTMLInputElement | null;
    const file = fileInput?.files?.[0] ?? null;

    if (mode === "create" && !file) {
      setLocalError("File audio wajib dipilih untuk suara baru.");
      return;
    }

    if (file) {
      if (!ACCEPTED_AUDIO_EXT.test(file.name)) {
        setLocalError(
          "Format file harus MP3, WAV, OGG, M4A, AAC, FLAC, atau WEBM.",
        );
        return;
      }
      if (file.size > MAX_AUDIO_BYTES) {
        setLocalError("Ukuran file audio maksimal 100 MB.");
        return;
      }
      if (file.type && !file.type.startsWith("audio/")) {
        setLocalError("Tipe file harus audio.");
        return;
      }

      const slug =
        String(formData.get("slug") ?? "")
          .trim()
          .toLowerCase() || "audio";
      const extMatch = file.name.match(ACCEPTED_AUDIO_EXT);
      const ext = extMatch ? extMatch[0].toLowerCase() : ".mp3";
      const pathname = `audio/admin/${slug}-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}${ext}`;

      setUploading(true);
      setProgress(0);
      try {
        const uploaded = await upload(pathname, file, {
          access: "public",
          handleUploadUrl: "/api/admin/blob-upload",
          clientPayload: JSON.stringify({ slug }),
          onUploadProgress: (event) => setProgress(event.percentage),
        });
        formData.set("blobUrl", uploaded.url);
        formData.set("blobPathname", uploaded.pathname);
        formData.set(
          "mimeType",
          uploaded.contentType || file.type || "audio/mpeg",
        );
        formData.set("fileSizeBytes", String(file.size));
      } catch (error) {
        setUploading(false);
        setProgress(null);
        setLocalError(
          error instanceof Error
            ? `Upload gagal: ${error.message}`
            : "Upload audio gagal. Coba lagi.",
        );
        return;
      }
      setUploading(false);
      setProgress(null);
    }

    formData.delete("audioFile");
    startTransition(() => {
      formAction(formData);
    });
  }

  const busy = uploading || pending;
  const errorMessage =
    localError ?? (state.status === "error" ? state.message : null);

  return (
    <section className="rounded-2xl border border-primary/25 bg-surface p-5 sm:p-6">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-lg font-semibold text-ink">
            {mode === "create" ? "Tambah Audio Baru" : `Edit "${sound?.name}"`}
          </h2>
          <p className="mt-0.5 text-xs text-muted-ink">
            {mode === "create"
              ? "Unggah file audio ke Vercel Blob lalu simpan metadata suara."
              : "Kosongkan file audio bila tidak ingin mengganti berkas yang ada."}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          aria-label="Tutup form"
          className="cursor-pointer rounded-full p-1.5 text-muted-ink transition-colors hover:bg-background hover:text-ink disabled:opacity-50"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {sound && <input type="hidden" name="id" value={sound.id} />}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="sound-name" className={labelClass}>
              Nama suara
            </label>
            <input
              id="sound-name"
              name="name"
              required
              defaultValue={sound?.name ?? ""}
              className={`mt-1 ${inputClass}`}
            />
          </div>
          <div>
            <label htmlFor="sound-slug" className={labelClass}>
              Slug
            </label>
            <input
              id="sound-slug"
              name="slug"
              required
              defaultValue={sound?.slug ?? ""}
              placeholder="mis. hujan_ringan"
              className={`mt-1 ${inputClass}`}
            />
          </div>
          <div>
            <label htmlFor="sound-category" className={labelClass}>
              Kategori
            </label>
            <select
              id="sound-category"
              name="categoryId"
              required
              defaultValue={sound?.categoryId ?? categories[0]?.id ?? ""}
              className={`mt-1 ${inputClass}`}
            >
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sound-icon" className={labelClass}>
              Ikon (nama Lucide)
            </label>
            <input
              id="sound-icon"
              name="icon"
              list="sound-icon-options"
              defaultValue={sound?.icon ?? "music"}
              className={`mt-1 ${inputClass}`}
            />
            <datalist id="sound-icon-options">
              {SOUND_ICON_NAMES.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </div>
        </div>

        <div>
          <label htmlFor="sound-description" className={labelClass}>
            Deskripsi
          </label>
          <textarea
            id="sound-description"
            name="description"
            required
            rows={2}
            defaultValue={sound?.description ?? ""}
            className={`mt-1 ${inputClass}`}
          />
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <label htmlFor="sound-loop-mode" className={labelClass}>
              Mode loop
            </label>
            <select
              id="sound-loop-mode"
              name="loopMode"
              defaultValue={sound?.loopMode ?? "continuous"}
              className={`mt-1 ${inputClass}`}
            >
              <option value="continuous">Continuous</option>
              <option value="interval">Interval</option>
            </select>
          </div>
          <div>
            <label htmlFor="sound-min-gap" className={labelClass}>
              Gap min (detik)
            </label>
            <input
              id="sound-min-gap"
              name="minGapSec"
              type="number"
              min={0}
              max={600}
              step="0.1"
              defaultValue={sound?.minGapSec ?? 0}
              className={`mt-1 ${inputClass}`}
            />
          </div>
          <div>
            <label htmlFor="sound-max-gap" className={labelClass}>
              Gap max (detik)
            </label>
            <input
              id="sound-max-gap"
              name="maxGapSec"
              type="number"
              min={0}
              max={600}
              step="0.1"
              defaultValue={sound?.maxGapSec ?? 0}
              className={`mt-1 ${inputClass}`}
            />
          </div>
          <div>
            <label htmlFor="sound-default-volume" className={labelClass}>
              Volume default
            </label>
            <input
              id="sound-default-volume"
              name="defaultVolume"
              type="number"
              min={0}
              max={100}
              step={1}
              required
              defaultValue={sound?.defaultVolume ?? 50}
              className={`mt-1 ${inputClass}`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="sound-sort-order" className={labelClass}>
              Urutan tampil
            </label>
            <input
              id="sound-sort-order"
              name="sortOrder"
              type="number"
              step={1}
              defaultValue={sound?.sortOrder ?? 0}
              className={`mt-1 ${inputClass}`}
            />
          </div>
          <div>
            <label htmlFor="sound-file" className={labelClass}>
              {mode === "create" ? "File audio" : "Ganti file audio (opsional)"}
            </label>
            <input
              id="sound-file"
              name="audioFile"
              type="file"
              accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac,.webm"
              className="mt-1 block w-full cursor-pointer rounded-xl border border-border bg-surface px-3 py-2 text-xs text-muted-ink file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-primary/10 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-primary"
            />
            {sound && (
              <p className="mt-1 truncate text-[11px] text-muted-ink">
                Saat ini: {sound.blobPathname}
              </p>
            )}
          </div>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
          <input
            type="checkbox"
            name="isActive"
            defaultChecked={sound?.isActive ?? true}
            className="h-4 w-4 accent-(--color-primary)"
          />
          <span>Tampilkan di katalog publik (aktif)</span>
        </label>

        {uploading && (
          <div className="space-y-1">
            <p className="inline-flex items-center gap-2 text-xs font-medium text-primary">
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Mengunggah audio{progress !== null ? ` (${progress}%)` : "..."}
            </p>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${progress ?? 0}%` }}
              />
            </div>
          </div>
        )}

        {errorMessage && (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
          >
            {errorMessage}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-surface transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{busy ? "Menyimpan..." : "Simpan suara"}</span>
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="cursor-pointer rounded-full border border-border px-4 py-2.5 text-sm font-medium text-muted-ink transition-colors hover:text-ink disabled:opacity-50"
          >
            Batal
          </button>
        </div>
      </form>
    </section>
  );
}
