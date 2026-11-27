export const PCM_INPUT_SAMPLE_RATE = 16000;
export const PCM_OUTPUT_SAMPLE_RATE = 24000;
export const PCM_CHANNELS = 1;

export type PcmFormat = "pcm16le";
export type AiListenerStatus = "idle" | "listening" | "paused" | "error";

/**
 * A mono, little-endian signed 16-bit PCM chunk captured from the browser at
 * 16 kHz. Socket.io sends `data` as a binary attachment.
 */
export interface AudioChunkMessage {
  roomId: string;
  /** Filled in by the signaling server; ignored if supplied by a client. */
  socketId?: string;
  sequence: number;
  sampleRate: 16000;
  channels: 1;
  format: "pcm16le";
  data: ArrayBuffer;
  capturedAt: number;
}

/**
 * A mono, little-endian signed 16-bit PCM chunk produced by the AI bridge at
 * 24 kHz. Browsers schedule these into an AudioBuffer for playback.
 */
export interface AiAudioChunkMessage {
  roomId: string;
  sequence: number;
  sampleRate: 24000;
  channels: 1;
  format: "pcm16le";
  data: ArrayBuffer;
}
