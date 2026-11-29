import type { ParticipantSummary } from "@callcraft/shared";
import { roomPresence } from "../services/roomPresence";
import type { AppSocket } from "./types";

export function requireMember(
  socket: AppSocket,
  roomId: string,
): ParticipantSummary | null {
  if (!roomId || socket.data.roomId !== roomId) {
    socket.emit("error", {
      message: "You are not a member of this room.",
      code: "NOT_IN_ROOM",
    });
    return null;
  }

  const member = roomPresence.getMember(roomId, socket.id);

  if (!member) {
    socket.emit("error", {
      message: "Your room membership has expired. Rejoin the room.",
      code: "MEMBERSHIP_EXPIRED",
    });
    return null;
  }

  return member;
}
