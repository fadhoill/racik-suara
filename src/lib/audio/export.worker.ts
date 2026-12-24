/// <reference lib="webworker" />
import { encodeWavFromChannels } from "./encode-wav";

interface EncodeWavRequest {
  type: "encode-wav";
  channels: ArrayBuffer[];
  sampleRate: number;
}

self.onmessage = (event: MessageEvent<EncodeWavRequest>) => {
  const { type, channels, sampleRate } = event.data;
  if (type !== "encode-wav") return;

  try {
    const floatChannels = channels.map((buf) => new Float32Array(buf));
    const wavBuffer = encodeWavFromChannels(floatChannels, sampleRate);
    self.postMessage(
      { ok: true, wavBuffer },
      { transfer: [wavBuffer] },
    );
  } catch (error) {
    self.postMessage({
      ok: false,
      error: error instanceof Error ? error.message : "Gagal mengemas file WAV.",
    });
  }
};
