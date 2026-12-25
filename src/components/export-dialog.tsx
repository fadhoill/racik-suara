"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Download, Loader2, X } from "lucide-react";
import { EXPORT_DURATION_OPTIONS, EXPORT_FORMAT_OPTIONS, estimateExportSizeMb, getExportFormatOption } from "@/lib/constants";
import {
  renderMixToAudio,
  triggerBlobDownload,
  type ExportClipInput,
} from "@/lib/audio/offline-exporter";
import type { AudioEngine } from "@/lib/audio/audio-engine";
import { formatTimecode } from "@/lib/timeline";
import type { ExportFormat, ExportStage } from "@/types/soundscape";

interface ExportDialogProps {
  open: boolean;
  mixName: string;
  activeClips: ExportClipInput[];
  masterVolume: number;
  timelineDurationSec: number;
  initialFormat: ExportFormat;
  getAudioEngine: () => AudioEngine | null;
  onClose: () => void;
}

function pickDurationForTimeline(timelineDurationSec: number): number {
  const match = EXPORT_DURATION_OPTIONS.find(
    (opt) => opt.seconds >= timelineDurationSec,
  );
  return match?.seconds ?? EXPORT_DURATION_OPTIONS[EXPORT_DURATION_OPTIONS.length - 1].seconds;
}

export function ExportDialog({
  open,
  mixName,
  activeClips,
  masterVolume,
  timelineDurationSec,
  initialFormat,
  getAudioEngine,
  onClose,
}: ExportDialogProps) {
  const [selectedSeconds, setSelectedSeconds] = useState<number>(() =>
    pickDurationForTimeline(timelineDurationSec),
  );
  const [format, setFormat] = useState<ExportFormat>(initialFormat);
  const [stage, setStage] = useState<ExportStage>("idle");
  const [progress, setProgress] = useState(0);
  const [detail, setDetail] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const isBusy =
    stage === "fetching" || stage === "rendering" || stage === "encoding";

  useEffect(() => {
    if (!open) {
      abortRef.current?.abort();
      abortRef.current = null;
      setStage("idle");
      setProgress(0);
      setDetail("");
      setErrorMessage(null);
    } else {
      setSelectedSeconds(pickDurationForTimeline(timelineDurationSec));
      setFormat(initialFormat);
    }
  }, [open, timelineDurationSec, initialFormat]);

  useEffect(() => {
    if (!isBusy) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isBusy]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isBusy) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, isBusy, onClose]);

  if (!open) return null;

  const durationOption =
    EXPORT_DURATION_OPTIONS.find((opt) => opt.seconds === selectedSeconds) ??
    EXPORT_DURATION_OPTIONS[0];
  const formatOption = getExportFormatOption(format);

  const handleStartExport = async () => {
    setErrorMessage(null);
    const controller = new AbortController();
    abortRef.current = controller;

    const safeSlug = mixName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const filename = `racik-bunyi-${safeSlug || "kustom"}-${durationOption.shortLabel}.${formatOption.extension}`;

    try {
      const blob = await renderMixToAudio({
        clips: activeClips,
        masterVolume,
        durationSec: selectedSeconds,
        format,
        filename,
        audioEngine: getAudioEngine(),
        signal: controller.signal,
        onProgress: (nextStage, nextPct, nextDetail) => {
          setStage(nextStage);
          setProgress(nextPct);
          setDetail(nextDetail);
        },
      });
      triggerBlobDownload(blob, filename);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setStage("idle");
        setProgress(0);
        setDetail("");
      } else {
        setStage("error");
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat mengekspor audio.",
        );
      }
    } finally {
      abortRef.current = null;
    }
  };

  const handleCancel = () => {
    if (isBusy) {
      abortRef.current?.abort();
    } else {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-dialog-title"
      onClick={() => {
        if (!isBusy) onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-border bg-surface p-6 shadow-[0_24px_60px_-20px_rgba(23,42,36,0.35)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2
              id="export-dialog-title"
              className="font-serif text-2xl font-semibold text-ink"
            >
              Ekspor Racikan Audio
            </h2>
            <p className="text-xs leading-relaxed text-muted-ink">
              Dirender langsung di browser sebagai file{" "}
              <strong>.{formatOption.extension}</strong> stereo tanpa membebani
              server.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            aria-label="Tutup dialog ekspor"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border text-secondary transition-colors hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Pilihan format */}
        <div className="mt-5 space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-secondary">
            Format File
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            {EXPORT_FORMAT_OPTIONS.map((option) => {
              const selected = option.id === format;
              return (
                <button
                  key={option.id}
                  type="button"
                  disabled={isBusy}
                  onClick={() => setFormat(option.id)}
                  aria-pressed={selected}
                  className={`flex cursor-pointer flex-col items-center gap-0.5 rounded-2xl border px-3 py-3 text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-60 ${
                    selected
                      ? "border-accent bg-accent/15 text-[#7d5126]"
                      : "border-border bg-background/60 text-ink hover:border-secondary"
                  }`}
                >
                  <span className="text-sm font-semibold">{option.label}</span>
                  <span className="text-[11px] leading-tight text-secondary">
                    {option.hint}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Pilihan durasi */}
        <div className="mt-5 space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-secondary">
            Pilih Durasi
          </p>
          <div className="grid grid-cols-3 gap-2.5">
            {EXPORT_DURATION_OPTIONS.map((option) => {
              const selected = option.seconds === selectedSeconds;
              return (
                <button
                  key={option.seconds}
                  type="button"
                  disabled={isBusy}
                  onClick={() => setSelectedSeconds(option.seconds)}
                  aria-pressed={selected}
                  className={`flex cursor-pointer flex-col items-center gap-0.5 rounded-2xl border px-3 py-3 text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-60 ${
                    selected
                      ? "border-primary bg-primary text-surface shadow-[0_4px_12px_rgba(41,72,59,0.2)]"
                      : "border-border bg-background/60 text-ink hover:border-secondary"
                  }`}
                >
                  <span className="text-sm font-semibold">{option.label}</span>
                  <span
                    className={`text-[11px] tabular-nums ${
                      selected ? "text-surface/80" : "text-secondary"
                    }`}
                  >
                    ~{estimateExportSizeMb(option.seconds, format)} MB
                  </span>
                </button>
              );
            })}
          </div>
          {selectedSeconds >= 600 && (
            <p className="rounded-xl bg-accent/12 px-3 py-2 text-[11px] leading-relaxed text-[#7c5127]">
              Durasi 10 menit memerlukan memori browser lebih besar (~212 MB saat
              render) dan encoding MP3 memakan waktu lebih lama. Disarankan
              memakai perangkat desktop.
            </p>
          )}
        </div>

        {/* Ringkasan clip aktif */}
        <div className="mt-5 rounded-2xl border border-border bg-background/55 p-3.5">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-ink">
              {activeClips.length} clip aktif · timeline{" "}
              {formatTimecode(timelineDurationSec)}
            </span>
            <span className="tabular-nums text-secondary">
              Master {masterVolume}%
            </span>
          </div>
          <ul className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
            {activeClips.map((clip) => (
              <li
                key={clip.id}
                className="rounded-full border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-ink"
              >
                {clip.sound.name}{" "}
                <span className="tabular-nums text-secondary">
                  @{formatTimecode(clip.startSec)} · {clip.volume}%
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Progress / status */}
        {stage !== "idle" && (
          <div className="mt-5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                {stage === "done" ? (
                  <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
                ) : isBusy ? (
                  <Loader2
                    className="h-4 w-4 animate-spin text-accent"
                    aria-hidden="true"
                  />
                ) : null}
                <span>
                  {stage === "error"
                    ? errorMessage ?? "Gagal mengekspor."
                    : detail}
                </span>
              </span>
              {stage !== "error" && (
                <span className="font-semibold tabular-nums text-secondary">
                  {progress}%
                </span>
              )}
            </div>
            {stage !== "error" && (
              <div className="h-2 w-full overflow-hidden rounded-full bg-border">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            )}
          </div>
        )}

        {/* Tombol aksi */}
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleCancel}
            className="cursor-pointer rounded-full border border-border bg-surface px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-background"
          >
            {isBusy ? "Batal" : stage === "done" ? "Tutup" : "Kembali"}
          </button>

          <button
            type="button"
            onClick={handleStartExport}
            disabled={isBusy || activeClips.length === 0}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-surface shadow-[0_4px_12px_rgba(194,142,89,0.3)] transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isBusy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Memproses...</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>
                  {stage === "done"
                    ? `Unduh Ulang ${formatOption.label}`
                    : `Mulai Ekspor ${formatOption.label}`}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
