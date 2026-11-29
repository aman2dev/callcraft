import { roomPresence } from "../services/roomPresence";
import { requireMember } from "./guards";
import type { AppServer, AppSocket } from "./types";

export function registerSignalingHandlers(
  io: AppServer,
  socket: AppSocket,
): void {
  socket.on("offer", (payload) => {
    if (!requireMember(socket, payload.roomId)) {
      return;
    }

    const target = roomPresence.getMember(
      payload.roomId,
      payload.targetSocketId,
    );

    if (!target) {
      socket.emit("error", {
        message: "The peer you tried to call has left the room.",
        code: "PEER_NOT_FOUND",
      });
      return;
    }

    if (payload.description?.type !== "offer") {
      socket.emit("error", {
        message: "Invalid offer payload.",
        code: "INVALID_OFFER",
      });
      return;
    }

    io.to(payload.targetSocketId).emit("offer", {
      roomId: payload.roomId,
      fromSocketId: socket.id,
      fromName: socket.data.participant?.name ?? "Guest",
      description: payload.description,
    });
  });

  socket.on("answer", (payload) => {
    if (!requireMember(socket, payload.roomId)) {
      return;
    }

    const target = roomPresence.getMember(
      payload.roomId,
      payload.targetSocketId,
    );

    if (!target) {
      socket.emit("error", {
        message: "The peer you tried to answer has left the room.",
        code: "PEER_NOT_FOUND",
      });
      return;
    }

    if (payload.description?.type !== "answer") {
      socket.emit("error", {
        message: "Invalid answer payload.",
        code: "INVALID_ANSWER",
      });
      return;
    }

    io.to(payload.targetSocketId).emit("answer", {
      roomId: payload.roomId,
      fromSocketId: socket.id,
      description: payload.description,
    });
  });

  socket.on("ice-candidate", (payload) => {
    if (!requireMember(socket, payload.roomId)) {
      return;
    }

    const target = roomPresence.getMember(
      payload.roomId,
      payload.targetSocketId,
    );

    if (!target) {
      return;
    }

    io.to(payload.targetSocketId).emit("ice-candidate", {
      roomId: payload.roomId,
      fromSocketId: socket.id,
      candidate: payload.candidate,
    });
  });
}
