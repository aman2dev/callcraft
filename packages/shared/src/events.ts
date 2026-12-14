import type { AiAudioChunkMessage, AudioChunkMessage } from "./audio";
import type {
  AiTranscriptPayload,
  DesignStatusPayload,
  DesignUpdatePayload,
} from "./design";
import type {
  ParticipantSummary,
  RoomStatePayload,
  RoomSummary,
} from "./room";
import type { SpecUpdatePayload } from "./spec";
import type {
  ClientAnswerPayload,
  ClientIceCandidatePayload,
  ClientOfferPayload,
  ServerAnswerPayload,
  ServerIceCandidatePayload,
  ServerOfferPayload,
} from "./webrtc";

export interface JoinRoomPayload {
  roomId: string;
  displayName: string;
}

export interface JoinRoomAck {
  ok: boolean;
  room?: RoomSummary;
  participantId?: string;
  participants?: ParticipantSummary[];
  aiListenerActive?: boolean;
  error?: string;
}

export interface ToggleMutePayload {
  roomId: string;
  muted: boolean;
}

export interface ToggleAiListenerPayload {
  roomId: string;
  active: boolean;
}

export interface LeaveRoomPayload {
  roomId: string;
}

export interface TextPromptPayload {
  roomId: string;
  text: string;
}

export interface RestoreDesignPayload {
  roomId: string;
  html: string;
  changeSummary?: string;
}

export interface UserJoinedPayload {
  participant: ParticipantSummary;
}

export interface UserLeftPayload {
  socketId: string;
  participantId: string;
  name: string;
}

export interface MuteToggledPayload {
  socketId: string;
  muted: boolean;
}

export interface AiListenerToggledPayload {
  roomId: string;
  active: boolean;
  bySocketId: string;
}

export interface SocketErrorPayload {
  message: string;
  code?: string;
}

/**
 * Events the browser sends to the signaling server.
 */
export interface ClientToServerEvents {
  "join-room": (
    payload: JoinRoomPayload,
    ack: (response: JoinRoomAck) => void,
  ) => void;
  offer: (payload: ClientOfferPayload) => void;
  answer: (payload: ClientAnswerPayload) => void;
  "ice-candidate": (payload: ClientIceCandidatePayload) => void;
  "toggle-mute": (payload: ToggleMutePayload) => void;
  "toggle-ai-listener": (payload: ToggleAiListenerPayload) => void;
  "audio-chunk": (payload: AudioChunkMessage) => void;
  "text-prompt": (payload: TextPromptPayload) => void;
  "restore-design": (payload: RestoreDesignPayload) => void;
  "leave-room": (payload: LeaveRoomPayload) => void;
}

/**
 * Events the signaling server broadcasts to the browser.
 */
export interface ServerToClientEvents {
  "room-state": (payload: RoomStatePayload) => void;
  "user-joined": (payload: UserJoinedPayload) => void;
  "user-left": (payload: UserLeftPayload) => void;
  offer: (payload: ServerOfferPayload) => void;
  answer: (payload: ServerAnswerPayload) => void;
  "ice-candidate": (payload: ServerIceCandidatePayload) => void;
  "mute-toggled": (payload: MuteToggledPayload) => void;
  "ai-listener-toggled": (payload: AiListenerToggledPayload) => void;
  "spec-updated": (payload: SpecUpdatePayload) => void;
  "design-updated": (payload: DesignUpdatePayload) => void;
  "design-status": (payload: DesignStatusPayload) => void;
  "ai-transcript": (payload: AiTranscriptPayload) => void;
  "ai-audio-chunk": (payload: AiAudioChunkMessage) => void;
  error: (payload: SocketErrorPayload) => void;
}
