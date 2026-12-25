"use client";

import { useActionState, useCallback, useState } from "react";
import { Eye, EyeOff, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import {
  deleteSoundAction,
  toggleSoundActiveAction,
} from "@/app/admin/actions";
import { getSoundIcon } from "@/lib/icon-map";
import {
  INITIAL_ADMIN_ACTION_STATE,
  type AdminCategoryOption,
  type AdminSoundRow,
} from "@/types/admin";
import { SoundFormPanel } from "./sound-form-panel";

type ActiveForm =
  | { type: "create" }
  | { type: "update"; sound: AdminSoundRow }
  | null;

interface SoundsManagerProps {
  categories: AdminCategoryOption[];
  sounds: AdminSoundRow[];
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function SoundsManager({ categories, sounds }: SoundsManagerProps) {
  const [activeForm, setActiveForm] = useState<ActiveForm>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const handleDone = useCallback((message: string) => {
    setActiveForm(null);
    setBanner(message);
  }, []);

  const handleCancel = useCallback(() => setActiveForm(null), []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Kelola Audio
          </h1>
          <p className="text-sm text-muted-ink">
            {sounds.length} suara terdaftar · ubah metadata, ganti berkas,
            aktif/nonaktifkan, atau hapus.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveForm({ type: "create" })}
          disabled={activeForm?.type === "create"}
          className="inline-flex cursor-pointer items-center justify-center gap-2 self-start rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-surface transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60 sm:self-auto"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Tambah Audio</span>
        </button>
      </div>

      {banner && (
        <p
          role="status"
          className="rounded-xl border border-primary/25 bg-primary/10 px-3.5 py-2.5 text-xs font-medium text-primary"
        >
          {banner}
        </p>
      )}

      {activeForm && (
        <SoundFormPanel
          key={
            activeForm.type === "create"
              ? "create"
              : `update-${activeForm.sound.id}`
          }
          mode={activeForm.type === "create" ? "create" : "update"}
          categories={categories}
          sound={activeForm.type === "update" ? activeForm.sound : undefined}
          onDone={handleDone}
          onCancel={handleCancel}
        />
      )}

      <section className="space-y-3">
        {sounds.length === 0 && (
          <p className="rounded-2xl border border-dashed border-border bg-surface p-6 text-center text-sm text-muted-ink">
            Belum ada suara. Tambahkan audio baru untuk mulai mengisi katalog.
          </p>
        )}

        {sounds.map((sound) => {
          const Icon = getSoundIcon(sound.icon);
          return (
            <article
              key={sound.id}
              className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-start gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-sm font-semibold text-ink">
                      {sound.name}
                    </h2>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                        sound.isActive
                          ? "bg-primary/10 text-primary"
                          : "bg-border text-muted-ink"
                      }`}
                    >
                      {sound.isActive ? "Aktif" : "Nonaktif"}
                    </span>
                  </div>
                  <p className="truncate text-xs text-muted-ink">
                    <code className="rounded bg-background px-1 py-0.5 text-[11px]">
                      {sound.slug}
                    </code>{" "}
                    · {sound.categoryName} · {formatBytes(sound.fileSizeBytes)}{" "}
                    · vol {sound.defaultVolume} ·{" "}
                    {sound.loopMode === "interval"
                      ? `interval ${sound.minGapSec}-${sound.maxGapSec}s`
                      : "continuous"}
                  </p>
                  <p className="line-clamp-1 text-xs text-muted-ink/80">
                    {sound.description}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <a
                  href={sound.blobUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full border border-border px-3 py-1.5 text-xs font-medium text-muted-ink transition-colors hover:border-primary/40 hover:text-primary"
                >
                  Cek audio
                </a>

                <button
                  type="button"
                  onClick={() => setActiveForm({ type: "update", sound })}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium text-muted-ink transition-colors hover:border-primary/40 hover:text-primary"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </button>

                <form action={toggleSoundActiveAction}>
                  <input type="hidden" name="id" value={sound.id} />
                  <input
                    type="hidden"
                    name="next"
                    value={sound.isActive ? "false" : "true"}
                  />
                  <button
                    type="submit"
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium text-muted-ink transition-colors hover:border-primary/40 hover:text-primary"
                  >
                    {sound.isActive ? (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{sound.isActive ? "Nonaktifkan" : "Aktifkan"}</span>
                  </button>
                </form>

                <SoundDeleteForm sound={sound} />
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}

function SoundDeleteForm({ sound }: { sound: AdminSoundRow }) {
  const [state, formAction, pending] = useActionState(
    deleteSoundAction,
    INITIAL_ADMIN_ACTION_STATE,
  );

  return (
    <div className="flex flex-col items-end gap-1">
      <form
        action={formAction}
        onSubmit={(event) => {
          const confirmed = window.confirm(
            `Hapus suara "${sound.name}" beserta file audionya? Tindakan ini tidak bisa dibatalkan.`,
          );
          if (!confirmed) event.preventDefault();
        }}
      >
        <input type="hidden" name="id" value={sound.id} />
        <button
          type="submit"
          disabled={pending}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>Hapus</span>
        </button>
      </form>
      {state.status === "error" && state.message && (
        <p role="alert" className="text-[11px] font-medium text-red-700">
          {state.message}
        </p>
      )}
    </div>
  );
}

