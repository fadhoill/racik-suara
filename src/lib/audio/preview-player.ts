"use client";

import type { SoundDTO } from "@/types/soundscape";

export type PreviewStatus = "idle" | "loading" | "playing" | "error";

export interface PreviewState {
  soundId: string | null;
  status: PreviewStatus;
  errorMessage?: string;
}

type PreviewListener = (state: PreviewState) => void;

/**
 * Lightweight single-track HTMLAudioElement previewer for checking audio type
 * inside the library cards without mixing into the multi-track AudioEngine or
 * waiting for full AudioBuffer decoding.
 */
export class PreviewPlayer {
  private audio: HTMLAudioElement | null = null;
  private activeSoundId: string | null = null;
  private listener: PreviewListener;

  constructor(listener: PreviewListener) {
    this.listener = listener;
  }

  public toggle(sound: SoundDTO) {
    if (this.activeSoundId === sound.id) {
      this.stop();
      return;
    }
    this.play(sound);
  }

  public play(sound: SoundDTO) {
    this.cleanupAudio();
    this.activeSoundId = sound.id;
    this.listener({ soundId: sound.id, status: "loading" });

    const audio = new Audio();
    audio.preload = "auto";
    audio.volume = 0.72;
    audio.loop = sound.loopMode === "continuous";
    audio.src = sound.blobUrl;

    audio.addEventListener("playing", () => {
      if (this.activeSoundId === sound.id) {
        this.listener({ soundId: sound.id, status: "playing" });
      }
    });

    audio.addEventListener("waiting", () => {
      if (this.activeSoundId === sound.id) {
        this.listener({ soundId: sound.id, status: "loading" });
      }
    });

    audio.addEventListener("ended", () => {
      if (this.activeSoundId === sound.id) {
        this.stop();
      }
    });

    audio.addEventListener("error", () => {
      if (this.activeSoundId === sound.id) {
        this.listener({
          soundId: sound.id,
          status: "error",
          errorMessage: "Gagal memuat pratinjau audio.",
        });
      }
    });

    this.audio = audio;
    void audio.play().catch((err: unknown) => {
      if (this.activeSoundId !== sound.id) return;
      if (err instanceof DOMException && err.name === "AbortError") return;
      this.listener({
        soundId: sound.id,
        status: "error",
        errorMessage: "Tidak dapat memutar pratinjau.",
      });
    });
  }

  public stop() {
    this.cleanupAudio();
    this.activeSoundId = null;
    this.listener({ soundId: null, status: "idle" });
  }

  private cleanupAudio() {
    if (!this.audio) return;
    this.audio.pause();
    this.audio.removeAttribute("src");
    this.audio.load();
    this.audio = null;
  }

  public dispose() {
    this.cleanupAudio();
    this.activeSoundId = null;
  }
}
