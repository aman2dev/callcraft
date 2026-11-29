import type { AudioChunkMessage } from "@callcraft/shared";
import { getAiSession } from "../services/aiSessionManager";
import { roomPresence } from "../services/roomPresence";
import { requireMember } from "./guards";
import type { AppSocket } from "./types";

const MAX_CHUNK_BYTES = 512 * 1024;

function toBuffer(data: unknown): Buffer | null {
  if (Buffer.isBuffer(data)) {
    return data;
  }

  if (data instanceof ArrayBuffer) {
    return Buffer.from(data);
  }

  if (ArrayBuffer.isView(data)) {
    return Buffer.from(
      data.buffer,
      data.byteOffset,
      data.byteLength,
    );
  }

  return null;
}

function toExactArrayBuffer(buffer: Buffer): ArrayBuffer {
  return buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength,
  ) as ArrayBuffer;
}

export function registerAudioHandlers(socket: AppSocket): void {
  socket.on("audio-chunk", (payload) => {
    if (!requireMember(socket, payload.roomId)) {
      return;
    }

    if (!roomPresence.isAiActive(payload.roomId)) {
      return;
    }

    const buffer = toBuffer(payload.data);

    if (!buffer || buffer.byteLength === 0 || buffer.byteLength > MAX_CHUNK_BYTES) {
      return;
    }

    const session = getAiSession(payload.roomId);

    if (!session) {
      return;
    }

    const chunk: AudioChunkMessage = {
      roomId: payload.roomId,
      socketId: socket.id,
      sequence: payload.sequence,
      sampleRate: 16000,
      channels: 1,
      format: "pcm16le",
      data: toExactArrayBuffer(buffer),
      capturedAt: payload.capturedAt || Date.now(),
    };

    session.pushAudio(chunk);
  });
}
