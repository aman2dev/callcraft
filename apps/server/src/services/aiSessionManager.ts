import type { AudioChunkMessage } from "@callcraft/shared";
import { env } from "../config/env";
import { logger } from "../config/logger";
import type { AppServer } from "../sockets/types";
import { GeminiLiveBridge } from "./geminiLiveBridge";
import {
  getSpecDocument,
  persistDesignHtml,
  persistSpecDocument,
} from "./roomService";

let io: AppServer | null = null;
const sessions = new Map<string, GeminiLiveBridge>();

export function configureAiSessions(server: AppServer): void {
  io = server;
}

export function getAiSession(roomId: string): GeminiLiveBridge | null {
  return sessions.get(roomId) ?? null;
}

export async function startAiListener(
  roomId: string,
  projectName: string,
): Promise<void> {
  let bridge = sessions.get(roomId);

  if (!bridge) {
    const existing = await getSpecDocument(roomId).catch(() => null);

    bridge = new GeminiLiveBridge({
      roomId,
      projectName,
      apiKey: env.GEMINI_API_KEY,
      model: env.GEMINI_LIVE_MODEL,
      designModel: env.GEMINI_DESIGN_MODEL,
      mockMode: env.AI_MOCK_MODE,
      initialSpec: existing?.jsonSpec ?? null,
      initialDesignHtml: existing?.designHtml ?? "",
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

    bridge.on("design", (payload) => {
      io?.to(roomId).emit("design-updated", payload);

      void persistDesignHtml(roomId, payload.html).catch((error: unknown) => {
        logger.error(`Failed to persist design HTML for room ${roomId}`, error);
      });
    });

    bridge.on("designStatus", (payload) => {
      io?.to(roomId).emit("design-status", payload);
    });

    bridge.on("transcript", (payload) => {
      io?.to(roomId).emit("ai-transcript", payload);
    });

    bridge.on("status", (status) => {
      logger.debug(`AI bridge ${roomId} is ${status}`);
    });

    bridge.on("error", (error) => {
      logger.error(`AI bridge error in room ${roomId}`, error);
      io?.to(roomId).emit("error", {
        message: error.message || "The AI agent hit an internal error.",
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

export function pushAiTextPrompt(roomId: string, text: string): void {
  sessions.get(roomId)?.pushTextPrompt(text);
}

export function restoreAiDesign(
  roomId: string,
  html: string,
  changeSummary?: string,
): void {
  const bridge = sessions.get(roomId);
  if (bridge) {
    bridge.restoreDesign(html, changeSummary);
    return;
  }

  io?.to(roomId).emit("design-updated", {
    roomId,
    html,
    title: "Restored design",
    changeSummary: changeSummary ?? "Restored earlier revision",
    revision: 1,
    updatedAt: new Date().toISOString(),
  });

  void persistDesignHtml(roomId, html).catch((error: unknown) => {
    logger.error(`Failed to persist restored design for room ${roomId}`, error);
  });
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
