export const DEFAULT_MASTER_VOLUME = 80;
export const DEFAULT_TIMELINE_DURATION_SEC = 60;
export const MIN_CLIP_SEC = 0.25;
export const DEFAULT_CLIP_DURATION_SEC = 15;
export const TIMELINE_SNAP_SEC = 0.5;
export const TIMELINE_ZOOM_LEVELS = [8, 12, 16, 24, 32] as const;
export const DEFAULT_TIMELINE_PX_PER_SEC = 16;
export const TIMELINE_LANE_HEADER_WIDTH = 176;
export const DEFAULT_CROSSFADE_SEC = 1.2;
export const DEFAULT_SAMPLE_RATE = 44_100;
export const EXPORT_FADE_IN_SEC = 0.5;
export const EXPORT_FADE_OUT_SEC = 2.0;
export const GAIN_SMOOTH_TIME_CONSTANT = 0.03;

export interface ExportDurationOption {
  label: string;
  shortLabel: string;
  seconds: number;
  estimatedWavMb: number;
}

// Stereo 16-bit PCM WAV at 44.1 kHz = 44100 * 2 * 2 = 176,400 bytes/sec
const WAV_BYTES_PER_SEC = DEFAULT_SAMPLE_RATE * 2 * 2;

export const EXPORT_DURATION_OPTIONS: ExportDurationOption[] = [
  {
    label: "1 Menit",
    shortLabel: "1m",
    seconds: 60,
    estimatedWavMb: Math.round(((60 * WAV_BYTES_PER_SEC) / (1024 * 1024)) * 10) / 10,
  },
  {
    label: "5 Menit",
    shortLabel: "5m",
    seconds: 300,
    estimatedWavMb: Math.round(((300 * WAV_BYTES_PER_SEC) / (1024 * 1024)) * 10) / 10,
  },
  {
    label: "10 Menit",
    shortLabel: "10m",
    seconds: 600,
    estimatedWavMb: Math.round(((600 * WAV_BYTES_PER_SEC) / (1024 * 1024)) * 10) / 10,
  },
];

export const LIMITER_SETTINGS = {
  threshold: -6,
  knee: 12,
  ratio: 4,
  attack: 0.01,
  release: 0.15,
} as const;
