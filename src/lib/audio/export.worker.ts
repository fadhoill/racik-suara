/// <reference lib="webworker" />
import { MP3_BITRATE_KBPS } from "@/lib/constants";
import { encodeMp3FromChannels } from "./encode-mp3";
import { encodeWavFromChannels } from "./encode-wav";

interface EncodeRequest {
  type: "encode";
  format: "wav" | "mp3";
  channels: ArrayBuffer[];
  sampleRate: number;
  bitrateKbps?: number;
}

self.onmessage = (event: MessageEvent<EncodeRequest>) => {
  const { type, format, channels, sampleRate, bitrateKbps } = event.data;
  if (type !== "encode") return;

  try {
    const floatChannels = channels.map((buf) => new Float32Array(buf));

    if (format === "mp3") {
      const mp3Bytes = encodeMp3FromChannels(floatChannels, sampleRate, {
        bitrateKbps: bitrateKbps ?? MP3_BITRATE_KBPS,
        onProgress: (ratio) => {
          self.postMessage({ type: "progress", progress: ratio });
        },
      });
      const mp3Buffer = mp3Bytes.buffer.slice(
        mp3Bytes.byteOffset,
        mp3Bytes.byteOffset + mp3Bytes.byteLength,
      ) as ArrayBuffer;
      self.postMessage(
        { type: "done", ok: true, buffer: mp3Buffer },
        { transfer: [mp3Buffer] },
      );
      return;
    }

    const wavBuffer = encodeWavFromChannels(floatChannels, sampleRate);
    self.postMessage(
      { type: "done", ok: true, buffer: wavBuffer },
      { transfer: [wavBuffer] },
    );
  } catch (error) {
    self.postMessage({
      type: "done",
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : `Gagal mengemas file ${format.toUpperCase()}.`,
    });
  }
};
