import type { ParticipantSummary } from "@callcraft/shared";

interface RoomRecord {
  title: string;
  members: Map<string, ParticipantSummary>;
  aiListenerActive: boolean;
}

export interface RemovedMember {
  member: ParticipantSummary;
  roomEmpty: boolean;
}

/**
 * In-memory presence for active voice rooms. Durable attendance is written to
 * PostgreSQL by the socket layer; this registry is the low-latency source of
 * truth for signaling and WebRTC roster updates.
 */
class RoomPresence {
  private readonly rooms = new Map<string, RoomRecord>();

  ensureRoom(roomId: string, title: string): void {
    const existing = this.rooms.get(roomId);

    if (existing) {
      existing.title = title;
      return;
    }

    this.rooms.set(roomId, {
      title,
      members: new Map(),
      aiListenerActive: false,
    });
  }

  getTitle(roomId: string): string | null {
    return this.rooms.get(roomId)?.title ?? null;
  }

  add(roomId: string, participant: ParticipantSummary): void {
    const room = this.rooms.get(roomId);

    if (!room) {
      throw new Error(`Cannot add participant to unknown room ${roomId}`);
    }

    room.members.set(participant.socketId, participant);
  }

  remove(roomId: string, socketId: string): RemovedMember | null {
    const room = this.rooms.get(roomId);

    if (!room) {
      return null;
    }

    const member = room.members.get(socketId);

    if (!member) {
      return null;
    }

    room.members.delete(socketId);
    const roomEmpty = room.members.size === 0;

    if (roomEmpty) {
      this.rooms.delete(roomId);
    }

    return { member, roomEmpty };
  }

  getMember(roomId: string, socketId: string): ParticipantSummary | null {
    return this.rooms.get(roomId)?.members.get(socketId) ?? null;
  }

  list(roomId: string): ParticipantSummary[] {
    return Array.from(this.rooms.get(roomId)?.members.values() ?? []);
  }

  setMuted(roomId: string, socketId: string, muted: boolean): void {
    const member = this.getMember(roomId, socketId);

    if (member) {
      member.muted = muted;
    }
  }

  setAiActive(roomId: string, active: boolean): void {
    const room = this.rooms.get(roomId);

    if (room) {
      room.aiListenerActive = active;
    }
  }

  isAiActive(roomId: string): boolean {
    return this.rooms.get(roomId)?.aiListenerActive ?? false;
  }

  deleteRoom(roomId: string): void {
    this.rooms.delete(roomId);
  }

  get size(): number {
    return this.rooms.size;
  }
}

export const roomPresence = new RoomPresence();
