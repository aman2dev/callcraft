export type RoomStatus = "ACTIVE" | "ENDED";

export type ParticipantRole = "human" | "agent";

export interface RoomSummary {
  id: string;
  title: string;
  status: RoomStatus;
  createdAt: string;
}

export interface RoomDetail extends RoomSummary {
  participantCount: number;
  hasSpec: boolean;
}

export interface ParticipantSummary {
  /** Database participant id. */
  id: string;
  /** Transport id used for WebRTC signaling. */
  socketId: string;
  name: string;
  role: ParticipantRole;
  muted: boolean;
  joinedAt: string;
}

export interface RoomStatePayload {
  roomId: string;
  participants: ParticipantSummary[];
  aiListenerActive: boolean;
}
