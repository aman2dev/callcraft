import { io, type Socket } from "socket.io-client";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from "@callcraft/shared";
import { SERVER_URL } from "./api";

export type RoomSocket = Socket<
  ServerToClientEvents,
  ClientToServerEvents
>;

export function createRoomSocket(): RoomSocket {
  return io(SERVER_URL, {
    transports: ["websocket"],
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: 8,
    reconnectionDelay: 750,
    timeout: 10_000,
  }) as RoomSocket;
}
