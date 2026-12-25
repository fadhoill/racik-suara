"use client";

  
import { useEffect, useRef, useState, startTransition } from "react";
import { useActionState } from "react";
import { Loader2, Plus, Save, Trash2, X } from "lucide-react";
import { createPresetAction, updatePresetAction } from "@/app/admin/actions";
import {
  INITIAL_ADMIN_ACTION_STATE,
  type AdminPresetRow,
  type AdminPresetSoundEntry,
} from "@/types/admin";

const inputClass =
  "w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20";
const labelClass = "block text-xs font-medium text-muted-ink";

export interface PresetSoundOption {
  id: string;
  name: string;
  categoryName: string;
}

interface PresetFormPanelProps {
  mode: "create" | "update";
  preset?: AdminPresetRow;
  soundOptions: PresetSoundOption[];
  onDone: (message: string) => void;
  onCancel: () => void;
}

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 50;
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function PresetFormPanel({
  mode,
  preset,
  soundOptions,
  onDone,
  onCancel,
}: PresetFormPanelProps) {
  const [state, formAction, pending] = useActionState(
    mode === "create" ? createPresetAction : updatePresetAction,
    INITIAL_ADMIN_ACTION_STATE,
  );
  const [entries, setEntries] = useState<AdminPresetSoundEntry[]>(
    preset?.sounds ?? [],
  );
  const [selectedSoundId, setSelectedSoundId] = useState("");
  const [selectedVolume, setSelectedVolume] = useState(50);
  const [localError, setLocalError] = useState<string | null>(null);
  const handledState = useRef<typeof state | null>(null);

  useEffect(() => {
    if (state.status === "success" && handledState.current !== state) {
      handledState.current = state;
      onDone(state.message ?? "Tersimpan.");
    }
  }, [state, onDone]);

  const soundNameById = new Map(soundOptions.map((s) => [s.id, s.name]));
  const availableOptions = soundOptions.filter(
    (option) => !entries.some((entry) => entry.soundId === option.id),
  );

  function handleAddEntry() {
    setLocalError(null);
    if (!selectedSoundId) {
      setLocalError("Pilih suara yang ingin ditambahkan ke preset.");
      return;
    }
    if (entries.some((entry) => entry.soundId === selectedSoundId)) {
      setLocalError("Suara tersebut sudah ada di daftar preset.");
      return;
    }
    setEntries((prev) => [
      ...prev,
      { soundId: selectedSoundId, volume: clampVolume(selectedVolume) },
    ]);
    setSelectedSoundId("");
    setSelectedVolume(50);
  }

  function handleVolumeChange(soundId: string, raw: string) {
    const volume = clampVolume(Number(raw));
    setEntries((prev) =>
      prev.map((entry) =>
        entry.soundId === soundId ? { ...entry, volume } : entry,
      ),
    );
  }

  function handleRemoveEntry(soundId: string) {
    setEntries((prev) => prev.filter((entry) => entry.soundId !== soundId));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError(null);

    if (entries.length === 0) {
      setLocalError("Preset wajib punya minimal satu suara.");
      return;
    }

    const formData = new FormData(event.currentTarget);
    formData.set("entries", JSON.stringify(entries));
    startTransition(() => {
      formAction(formData);
    });
  }

  const errorMessage =
    localError ?? (state.status === "error" ? state.message : null);

  return (
    <section className="rounded-2xl border border-primary/25 bg-surface p-5 sm:p-6">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-lg font-semibold text-ink">
            {mode === "create" ? "Tambah Preset Baru" : `Edit "${preset?.name}"`}
          </h2>
          <p className="mt-0.5 text-xs text-muted-ink">
            Atur kombinasi suara dan volumenya untuk satu suasana siap pakai.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          disabled={pending}
          aria-label="Tutup form"
          className="cursor-pointer rounded-full p-1.5 text-muted-ink transition-colors hover:bg-background hover:text-ink disabled:opacity-50"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {preset && <input type="hidden" name="id" value={preset.id} />}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="preset-name" className={labelClass}>
              Nama preset
            </label>
            <input
              id="preset-name"
              name="name"
              required
              defaultValue={preset?.name ?? ""}
              className={`mt-1 ${inputClass}`}
            />
          </div>
          <div>
            <label htmlFor="preset-slug" className={labelClass}>
              Slug
            </label>
            <input
              id="preset-slug"
              name="slug"
              required
              defaultValue={preset?.slug ?? ""}
              placeholder="mis. fokus_malam"
              className={`mt-1 ${inputClass}`}
            />
          </div>
          <div>
            <label htmlFor="preset-mood" className={labelClass}>
              Tag suasana
            </label>
            <input
              id="preset-mood"
              name="moodTag"
              required
              defaultValue={preset?.moodTag ?? ""}
              placeholder="mis. Fokus"
              className={`mt-1 ${inputClass}`}
            />
          </div>
          <div>
            <label htmlFor="preset-sort-order" className={labelClass}>
              Urutan tampil
            </label>
            <input
              id="preset-sort-order"
              name="sortOrder"
              type="number"
              step={1}
              defaultValue={preset?.sortOrder ?? 0}
              className={`mt-1 ${inputClass}`}
            />
          </div>
        </div>

        <div>
          <label htmlFor="preset-description" className={labelClass}>
            Deskripsi
          </label>
          <textarea
            id="preset-description"
            name="description"
            required
            rows={2}
            defaultValue={preset?.description ?? ""}
            className={`mt-1 ${inputClass}`}
          />
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
          <input
            type="checkbox"
            name="isActive"
            defaultChecked={preset?.isActive ?? true}
            className="h-4 w-4 accent-(--color-primary)"
          />
          <span>Tampilkan di katalog publik (aktif)</span>
        </label>

        <div className="space-y-3 rounded-2xl border border-border bg-background/60 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-ink">
              Suara dalam preset
            </h3>
            <span className="text-xs text-muted-ink">
              {entries.length} suara
            </span>
          </div>

          {entries.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-3 py-3 text-xs text-muted-ink">
              Belum ada suara. Pilih suara di bawah lalu tambahkan.
            </p>
          ) : (
            <ul className="space-y-2">
              {entries.map((entry) => (
                <li
                  key={entry.soundId}
                  className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2"
                >
                  <span className="min-w-0 flex-1 truncate text-xs font-medium text-ink">
                    {soundNameById.get(entry.soundId) ?? entry.soundId}
                  </span>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-muted-ink">
                    <span>Vol</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={entry.volume}
                      onChange={(e) =>
                        handleVolumeChange(entry.soundId, e.target.value)
                      }
                      className="w-16 rounded-lg border border-border bg-surface px-2 py-1 text-xs text-ink outline-none focus:border-primary"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => handleRemoveEntry(entry.soundId)}
                    aria-label={`Hapus ${soundNameById.get(entry.soundId) ?? "suara"}`}
                    className="cursor-pointer rounded-full p-1.5 text-muted-ink transition-colors hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label htmlFor="preset-add-sound" className={labelClass}>
                Tambah suara
              </label>
              <select
                id="preset-add-sound"
                value={selectedSoundId}
                onChange={(e) => setSelectedSoundId(e.target.value)}
                className={`mt-1 ${inputClass}`}
              >
                <option value="">— Pilih suara —</option>
                {availableOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name} ({option.categoryName})
                  </option>
                ))}
              </select>
            </div>
            <div className="w-28">
              <label htmlFor="preset-add-volume" className={labelClass}>
                Volume
              </label>
              <input
                id="preset-add-volume"
                type="number"
                min={0}
                max={100}
                step={1}
                value={selectedVolume}
                onChange={(e) => setSelectedVolume(Number(e.target.value))}
                className={`mt-1 ${inputClass}`}
              />
            </div>
            <button
              type="button"
              onClick={handleAddEntry}
              disabled={availableOptions.length === 0}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full border border-primary/40 px-4 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tambah</span>
            </button>
          </div>
        </div>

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
            disabled={pending}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-surface transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{pending ? "Menyimpan..." : "Simpan preset"}</span>
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={pending}
            className="cursor-pointer rounded-full border border-border px-4 py-2.5 text-sm font-medium text-muted-ink transition-colors hover:text-ink disabled:opacity-50"
          >
            Batal
          </button>
        </div>
      </form>
    </section>
  );
}
