import { participantRepository, roomRepository } from "@callcraft/db";
import type {
  JoinRoomAck,
  ParticipantSummary,
} from "@callcraft/shared";
import { logger } from "../config/logger";
import {
  closeAiSession,
  pauseAiListener,
  pushAiTextPrompt,
  restoreAiDesign,
  startAiListener,
} from "../services/aiSessionManager";
import { roomPresence } from "../services/roomPresence";
import { toRoomSummary } from "../services/roomService";
import { requireMember } from "./guards";
import type { AppServer, AppSocket } from "./types";

function leaveCurrentRoom(
  io: AppServer,
  socket: AppSocket,
  notify: boolean,
): void {
  const roomId = socket.data.roomId;

  if (!roomId) {
    return;
  }

  const removed = roomPresence.remove(roomId, socket.id);
  socket.leave(roomId);
  socket.data.roomId = undefined;
  socket.data.participant = undefined;

  if (!removed) {
    return;
  }

  if (notify) {
    io.to(roomId).emit("user-left", {
      socketId: socket.id,
      participantId: removed.member.id,
      name: removed.member.name,
    });
  }

  if (removed.roomEmpty) {
    closeAiSession(roomId);
  }
}

export function registerRoomHandlers(
  io: AppServer,
  socket: AppSocket,
): void {
  socket.on("join-room", async (payload, ack) => {
    const respond: (response: JoinRoomAck) => void =
      typeof ack === "function" ? ack : () => undefined;

    try {
      const roomId = payload.roomId?.trim();
      const displayName = payload.displayName?.trim().slice(0, 60);

      if (!roomId || !displayName) {
        respond({
          ok: false,
          error: "A room id and display name are required.",
        });
        return;
      }

      const room = await roomRepository.findById(roomId);

      if (!room) {
        respond({ ok: false, error: "That room does not exist." });
        return;
      }

      if (room.status !== "ACTIVE") {
        respond({ ok: false, error: "That room has ended." });
        return;
      }

      leaveCurrentRoom(io, socket, true);

      const participant = await participantRepository.create({
        roomId,
        name: displayName,
      });

      const member: ParticipantSummary = {
        id: participant.id,
        socketId: socket.id,
        name: displayName,
        role: "human",
        muted: false,
        joinedAt: new Date().toISOString(),
      };

      roomPresence.ensureRoom(roomId, room.title);
      roomPresence.add(roomId, member);

      socket.data.roomId = roomId;
      socket.data.participant = member;
      socket.join(roomId);

      const participants = roomPresence.list(roomId);
      const aiListenerActive = roomPresence.isAiActive(roomId);

      respond({
        ok: true,
        room: toRoomSummary(room),
        participantId: participant.id,
        participants,
        aiListenerActive,
      });

      socket.emit("room-state", {
        roomId,
        participants,
        aiListenerActive,
      });

      socket.to(roomId).emit("user-joined", { participant: member });

      logger.info(
        `Participant ${displayName} (${socket.id}) joined room ${roomId}`,
      );
    } catch (error) {
      logger.error("Failed to join room", error);
      respond({
        ok: false,
        error: "Could not join the room. Please try again.",
      });
    }
  });

  socket.on("leave-room", (payload) => {
    if (!requireMember(socket, payload.roomId)) {
      return;
    }

    leaveCurrentRoom(io, socket, true);
  });

  socket.on("toggle-mute", (payload) => {
    if (!requireMember(socket, payload.roomId)) {
      return;
    }

    roomPresence.setMuted(payload.roomId, socket.id, payload.muted);

    socket.to(payload.roomId).emit("mute-toggled", {
      socketId: socket.id,
      muted: payload.muted,
    });
  });

  socket.on("toggle-ai-listener", (payload) => {
    if (!requireMember(socket, payload.roomId)) {
      return;
    }

    const roomId = payload.roomId;
    const active = Boolean(payload.active);

    roomPresence.setAiActive(roomId, active);

    io.to(roomId).emit("ai-listener-toggled", {
      roomId,
      active,
      bySocketId: socket.id,
    });

    if (active) {
      void startAiListener(
        roomId,
        roomPresence.getTitle(roomId) ?? "Untitled project",
      );
    } else {
      pauseAiListener(roomId);
    }
  });

  socket.on("text-prompt", async (payload) => {
    if (!requireMember(socket, payload.roomId)) {
      return;
    }

    const text = payload.text?.trim();
    if (!text) {
      return;
    }

    const roomId = payload.roomId;

    if (!roomPresence.isAiActive(roomId)) {
      roomPresence.setAiActive(roomId, true);
      io.to(roomId).emit("ai-listener-toggled", {
        roomId,
        active: true,
        bySocketId: socket.id,
      });
      await startAiListener(
        roomId,
        roomPresence.getTitle(roomId) ?? "Untitled project",
      );
    }

    pushAiTextPrompt(roomId, text);
  });

  socket.on("restore-design", (payload) => {
    if (!requireMember(socket, payload.roomId)) {
      return;
    }

    if (!payload.html?.trim()) {
      return;
    }

    restoreAiDesign(payload.roomId, payload.html, payload.changeSummary);
  });

  socket.on("disconnect", (reason) => {
    logger.debug(`Socket ${socket.id} disconnected: ${reason}`);
    leaveCurrentRoom(io, socket, true);
  });
}
