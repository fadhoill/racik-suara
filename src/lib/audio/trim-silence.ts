export interface TrimBounds {
  offsetSec: number;
  durationSec: number;
}

const DEFAULT_THRESHOLD_AMP = Math.pow(10, -55 / 20); // ~0.001778 (-55 dB)
const MAX_TRIM_SEC = 0.25; // Never over-trim genuine ambient fade-ins/outs

/**
 * Finds leading and trailing priming/padding silence typical of MP3 encoders.
 * Only trims up to MAX_TRIM_SEC on each side to preserve intentional audio tails.
 */
export function findTrimBounds(
  buffer: AudioBuffer,
  threshold = DEFAULT_THRESHOLD_AMP,
): TrimBounds {
  const sampleRate = buffer.sampleRate;
  const totalSamples = buffer.length;
  const fullDuration = buffer.duration;

  if (totalSamples === 0 || fullDuration <= 0.5) {
    return { offsetSec: 0, durationSec: fullDuration };
  }

  const maxTrimSamples = Math.min(
    Math.floor(MAX_TRIM_SEC * sampleRate),
    Math.floor(totalSamples * 0.1),
  );
  const channels = Math.min(buffer.numberOfChannels, 2);
  const channelData: Float32Array[] = [];
  for (let c = 0; c < channels; c++) {
    channelData.push(buffer.getChannelData(c));
  }

  let startSample = 0;
  for (let i = 0; i < maxTrimSamples; i++) {
    let peak = 0;
    for (let c = 0; c < channels; c++) {
      const v = Math.abs(channelData[c][i]);
      if (v > peak) peak = v;
    }
    if (peak >= threshold) {
      startSample = i;
      break;
    }
    startSample = i;
  }

  let endSample = totalSamples;
  const minEndSample = totalSamples - maxTrimSamples;
  for (let i = totalSamples - 1; i >= minEndSample; i--) {
    let peak = 0;
    for (let c = 0; c < channels; c++) {
      const v = Math.abs(channelData[c][i]);
      if (v > peak) peak = v;
    }
    if (peak >= threshold) {
      endSample = i + 1;
      break;
    }
    endSample = i;
  }

  const trimmedLength = endSample - startSample;
  if (trimmedLength <= sampleRate * 0.25) {
    return { offsetSec: 0, durationSec: fullDuration };
  }

  return {
    offsetSec: startSample / sampleRate,
    durationSec: trimmedLength / sampleRate,
  };
}
