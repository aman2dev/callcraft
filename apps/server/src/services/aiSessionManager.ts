import type { AudioChunkMessage } from "@callcraft/shared";
import { env } from "../config/env";
import { logger } from "../config/logger";
import type { AppServer } from "../sockets/types";
import { GeminiLiveBridge } from "./geminiLiveBridge";
import { persistSpecDocument } from "./roomService";

let io: AppServer | null = null;
const sessions = new Map<string, GeminiLiveBridge>();

export function configureAiSessions(server: AppServer): void {
  io = server;
}

export function getAiSession(roomId: string): GeminiLiveBridge | null {
  return sessions.get(roomId) ?? null;
}

export function startAiListener(roomId: string, projectName: string): void {
  let bridge = sessions.get(roomId);

  if (!bridge) {
    bridge = new GeminiLiveBridge({
      roomId,
      projectName,
      apiKey: env.GEMINI_API_KEY,
      model: env.GEMINI_LIVE_MODEL,
      mockMode: env.AI_MOCK_MODE,
    });

    bridge.on("audio", (chunk) => {
      io?.to(roomId).emit("ai-audio-chunk", chunk);
    });

    bridge.on("spec", (payload) => {
      io?.to(roomId).emit("spec-updated", payload);

      void persistSpecDocument(
        roomId,
        payload.markdown,
        payload.jsonSpec,
      ).catch((error: unknown) => {
        logger.error(`Failed to persist spec for room ${roomId}`, error);
      });
    });

    bridge.on("status", (status) => {
      logger.debug(`AI bridge ${roomId} is ${status}`);
    });

    bridge.on("error", (error) => {
      logger.error(`AI bridge error in room ${roomId}`, error);
      io?.to(roomId).emit("error", {
        message: "The AI agent hit an internal error.",
        code: "AI_BRIDGE_ERROR",
      });
    });

    sessions.set(roomId, bridge);
  }

  bridge.start();
}

export function pauseAiListener(roomId: string): void {
  sessions.get(roomId)?.pause();
}

export function pushAiAudio(
  roomId: string,
  chunk: AudioChunkMessage,
): void {
  sessions.get(roomId)?.pushAudio(chunk);
}

export function closeAiSession(roomId: string): void {
  const bridge = sessions.get(roomId);

  if (!bridge) {
    return;
  }

  bridge.close();
  sessions.delete(roomId);
  logger.debug(`Closed AI session for room ${roomId}`);
}
