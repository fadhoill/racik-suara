"use client";

import { useActionState, useCallback, useState } from "react";
import { Eye, EyeOff, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import {
  deletePresetAction,
  togglePresetActiveAction,
} from "@/app/admin/actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  INITIAL_ADMIN_ACTION_STATE,
  type AdminPresetRow,
} from "@/types/admin";
import {
  PresetFormPanel,
  type PresetSoundOption,
} from "./preset-form-panel";

type ActiveForm =
  | { type: "create" }
  | { type: "update"; preset: AdminPresetRow }
  | null;

interface PresetsManagerProps {
  presets: AdminPresetRow[];
  soundOptions: PresetSoundOption[];
}

export function PresetsManager({ presets, soundOptions }: PresetsManagerProps) {
  const [activeForm, setActiveForm] = useState<ActiveForm>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const handleDone = useCallback((message: string) => {
    setActiveForm(null);
    setBanner(message);
  }, []);

  const handleCancel = useCallback(() => setActiveForm(null), []);

  const soundNameById = new Map(soundOptions.map((s) => [s.id, s.name]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Kelola Preset
          </h1>
          <p className="text-sm text-muted-ink">
            {presets.length} preset suasana · atur kombinasi suara dan volume
            untuk tiap preset.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveForm({ type: "create" })}
          disabled={activeForm?.type === "create" || soundOptions.length === 0}
          className="inline-flex cursor-pointer items-center justify-center gap-2 self-start rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-surface transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60 sm:self-auto"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Tambah Preset</span>
        </button>
      </div>

      {soundOptions.length === 0 && (
        <p
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800"
        >
          Belum ada suara di database. Tambahkan audio terlebih dahulu sebelum
          membuat preset.
        </p>
      )}

      {banner && (
        <p
          role="status"
          className="rounded-xl border border-primary/25 bg-primary/10 px-3.5 py-2.5 text-xs font-medium text-primary"
        >
          {banner}
        </p>
      )}

      <Dialog
        open={activeForm !== null}
        onOpenChange={(open) => {
          if (!open) setActiveForm(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto bg-surface text-ink ring-border sm:max-w-2xl">
          {activeForm && (
            <PresetFormPanel
              key={
                activeForm.type === "create"
                  ? "create"
                  : `update-${activeForm.preset.id}`
              }
              mode={activeForm.type === "create" ? "create" : "update"}
              preset={activeForm.type === "update" ? activeForm.preset : undefined}
              soundOptions={soundOptions}
              onDone={handleDone}
              onCancel={handleCancel}
            />
          )}
        </DialogContent>
      </Dialog>

      <section className="space-y-3">
        {presets.length === 0 && (
          <p className="rounded-2xl border border-dashed border-border bg-surface p-6 text-center text-sm text-muted-ink">
            Belum ada preset. Buat preset suasana baru dari kombinasi suara yang
            tersedia.
          </p>
        )}

        {presets.map((preset) => (
          <article
            key={preset.id}
            className="space-y-3 rounded-2xl border border-border bg-surface p-4"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-sm font-semibold text-ink">
                    {preset.name}
                  </h2>
                  <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent">
                    {preset.moodTag}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                      preset.isActive
                        ? "bg-primary/10 text-primary"
                        : "bg-border text-muted-ink"
                    }`}
                  >
                    {preset.isActive ? "Aktif" : "Nonaktif"}
                  </span>
                </div>
                <p className="truncate text-xs text-muted-ink">
                  <code className="rounded bg-background px-1 py-0.5 text-[11px]">
                    {preset.slug}
                  </code>{" "}
                  · urutan {preset.sortOrder} · {preset.sounds.length} suara
                </p>
                <p className="line-clamp-1 text-xs text-muted-ink/80">
                  {preset.description}
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveForm({ type: "update", preset })}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium text-muted-ink transition-colors hover:border-primary/40 hover:text-primary"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </button>

                <form action={togglePresetActiveAction}>
                  <input type="hidden" name="id" value={preset.id} />
                  <input
                    type="hidden"
                    name="next"
                    value={preset.isActive ? "false" : "true"}
                  />
                  <button
                    type="submit"
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium text-muted-ink transition-colors hover:border-primary/40 hover:text-primary"
                  >
                    {preset.isActive ? (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{preset.isActive ? "Nonaktifkan" : "Aktifkan"}</span>
                  </button>
                </form>

                <PresetDeleteForm preset={preset} />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {preset.sounds.map((entry) => (
                <span
                  key={entry.soundId}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 text-[11px] text-muted-ink"
                >
                  <span className="font-medium text-ink">
                    {soundNameById.get(entry.soundId) ?? entry.soundId}
                  </span>
                  <span className="tabular-nums">{entry.volume}%</span>
                </span>
              ))}
              {preset.sounds.length === 0 && (
                <span className="text-[11px] text-muted-ink">
                  Belum ada suara di preset ini.
                </span>
              )}
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}

function PresetDeleteForm({ preset }: { preset: AdminPresetRow }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    deletePresetAction,
    INITIAL_ADMIN_ACTION_STATE,
  );

  return (
    <>
      <Button
        type="button"
        variant="destructive"
        size="sm"
        onClick={() => setOpen(true)}
        className="rounded-full"
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Hapus</span>
      </Button>

      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent className="bg-surface text-ink ring-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-serif text-ink">
              Hapus preset &quot;{preset.name}&quot;?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-muted-ink">
              Preset beserta daftar suara dan volumenya akan dihapus permanen.
              Suara yang dipakai preset tidak ikut terhapus. Tindakan ini tidak
              bisa dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <form action={formAction} className="space-y-3">
            <input type="hidden" name="id" value={preset.id} />

            {state.status === "error" && state.message && (
              <p
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
              >
                {state.message}
              </p>
            )}

            <AlertDialogFooter className="border-border bg-background/60">
              <AlertDialogCancel disabled={pending}>Batal</AlertDialogCancel>
              <AlertDialogAction type="submit" disabled={pending}>
                {pending ? (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{pending ? "Menghapus..." : "Ya, hapus"}</span>
              </AlertDialogAction>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
