import type { Server as HttpServer } from "node:http";
import { PCM_INPUT_SAMPLE_RATE } from "@callcraft/shared";
import { WebSocketServer, type RawData } from "ws";
import { logger } from "../config/logger";
import { getAiSession } from "../services/aiSessionManager";
import { roomPresence } from "../services/roomPresence";

const AUDIO_WS_PATH = "/ws/audio";
const MAX_FRAME_BYTES = 512 * 1024;

function toBuffer(data: RawData): Buffer {
  if (Buffer.isBuffer(data)) {
    return data;
  }

  if (Array.isArray(data)) {
    return Buffer.concat(data);
  }

  if (data instanceof ArrayBuffer) {
    return Buffer.from(data);
  }

  return Buffer.from(data);
}

function toExactArrayBuffer(buffer: Buffer): ArrayBuffer {
  return buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength,
  ) as ArrayBuffer;
}

/**
 * Optional low-overhead transport for clients (or native audio gateways) that
 * would rather stream raw PCM16 frames than use Socket.io events.
 *
 * Connect to `ws://localhost:4000/ws/audio?roomId=<id>` and send binary frames
 * containing mono 16 kHz PCM16LE audio. The AI bridge output is still
 * broadcast to the room over Socket.io.
 */
export function attachAudioWebSocket(
  server: HttpServer,
): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (request, socket, head) => {
    const url = new URL(
      request.url ?? "/",
      `http://${request.headers.host ?? "localhost"}`,
    );

    if (url.pathname !== AUDIO_WS_PATH) {
      return;
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit("connection", ws, request);
    });
  });

  wss.on("connection", (ws, request) => {
    const url = new URL(
      request.url ?? "/",
      `http://${request.headers.host ?? "localhost"}`,
    );
    const roomId = url.searchParams.get("roomId")?.trim();

    if (!roomId) {
      ws.close(1008, "roomId query parameter is required");
      return;
    }

    if (!roomPresence.isAiActive(roomId) || !getAiSession(roomId)) {
      ws.close(1013, "AI listener is not active for this room");
      return;
    }

    let sequence = 0;

    ws.send(
      JSON.stringify({
        type: "ready",
        roomId,
        inputSampleRate: PCM_INPUT_SAMPLE_RATE,
      }),
    );

    ws.on("message", (data, isBinary) => {
      if (!isBinary) {
        ws.send(
          JSON.stringify({
            type: "error",
            message: "Send binary PCM16LE frames only.",
          }),
        );
        return;
      }

      const session = getAiSession(roomId);

      if (!session) {
        ws.close(1013, "AI listener stopped");
        return;
      }

      const buffer = toBuffer(data);

      if (
        buffer.byteLength === 0 ||
        buffer.byteLength > MAX_FRAME_BYTES
      ) {
        return;
      }

      session.pushAudio({
        roomId,
        socketId: "ws-audio-gateway",
        sequence,
        sampleRate: 16000,
        channels: 1,
        format: "pcm16le",
        data: toExactArrayBuffer(buffer),
        capturedAt: Date.now(),
      });

      sequence += 1;
    });

    ws.on("error", (error) => {
      logger.warn(`Audio WebSocket error in room ${roomId}`, error);
    });

    ws.on("close", () => {
      logger.debug(`Audio WebSocket closed for room ${roomId}`);
    });
  });

  logger.info(`Audio WebSocket gateway listening on ${AUDIO_WS_PATH}`);
  return wss;
}
