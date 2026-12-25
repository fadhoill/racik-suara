import { Mp3Encoder } from "@breezystack/lamejs";

const MP3_BLOCK_SIZE = 1152;

export interface EncodeMp3Options {
  bitrateKbps: number;
  /** Dipanggil dengan rasio 0..1 selama proses encoding. */
  onProgress?: (ratio: number) => void;
}

/**
 * Encodes 16-bit PCM MP3 (mono/stereo) dari Float32 channels memakai lamejs.
 * Berjalan identik di Web Worker maupun main thread.
 */
export function encodeMp3FromChannels(
  channels: Float32Array[],
  sampleRate: number,
  { bitrateKbps, onProgress }: EncodeMp3Options,
): Uint8Array {
  const numChannels = channels.length;
  if (numChannels === 0) {
    throw new Error("encodeMp3FromChannels requires at least one channel");
  }

  const left = floatToInt16(channels[0]);
  const right = numChannels > 1 ? floatToInt16(channels[1]) : undefined;
  const numFrames = left.length;
  const encoder = new Mp3Encoder(right ? 2 : 1, sampleRate, bitrateKbps);

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  const totalBlocks = Math.max(1, Math.ceil(numFrames / MP3_BLOCK_SIZE));
  const progressStep = Math.max(1, Math.floor(totalBlocks / 50));

  for (
    let offset = 0, block = 0;
    offset < numFrames;
    offset += MP3_BLOCK_SIZE, block++
  ) {
    const end = Math.min(offset + MP3_BLOCK_SIZE, numFrames);
    const leftChunk = left.subarray(offset, end);
    const encoded = right
      ? encoder.encodeBuffer(leftChunk, right.subarray(offset, end))
      : encoder.encodeBuffer(leftChunk);
    if (encoded.length > 0) {
      chunks.push(encoded);
      totalBytes += encoded.length;
    }
    if (block % progressStep === 0) {
      onProgress?.(end / numFrames);
    }
  }

  const flushed = encoder.flush();
  if (flushed.length > 0) {
    chunks.push(flushed);
    totalBytes += flushed.length;
  }

  const output = new Uint8Array(totalBytes);
  let writeOffset = 0;
  for (const chunk of chunks) {
    output.set(chunk, writeOffset);
    writeOffset += chunk.length;
  }

  onProgress?.(1);
  return output;
}

function floatToInt16(samples: Float32Array): Int16Array {
  const output = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i];
    const clamped = sample < -1 ? -1 : sample > 1 ? 1 : sample;
    output[i] =
      clamped < 0
        ? Math.round(clamped * 0x8000)
        : Math.round(clamped * 0x7fff);
  }
  return output;
}
