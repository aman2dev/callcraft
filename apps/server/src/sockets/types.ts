import type { Server, Socket } from "socket.io";
import type {
  ClientToServerEvents,
  ParticipantSummary,
  ServerToClientEvents,
} from "@callcraft/shared";

export interface SocketData {
  roomId?: string;
  participant?: ParticipantSummary;
}

/** No server-to-server events are used by this scaffold. */
export type InterServerEvents = Record<string, never>;

export type AppServer = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;

export type AppSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;
