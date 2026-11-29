import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from "@callcraft/shared";
import { env } from "../config/env";
import { logger } from "../config/logger";
import { configureAiSessions } from "../services/aiSessionManager";
import { registerAudioHandlers } from "./audioHandler";
import { registerRoomHandlers } from "./roomHandler";
import { registerSignalingHandlers } from "./signalingHandler";
import type {
  AppServer,
  InterServerEvents,
  SocketData,
} from "./types";

export function createSocketServer(httpServer: HttpServer): AppServer {
  const io = new Server<
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    SocketData
  >(httpServer, {
    cors: {
      origin: env.CLIENT_ORIGINS,
      credentials: true,
    },
    maxHttpBufferSize: 1_000_000,
    pingTimeout: 20_000,
    // The `ws` audio gateway shares this HTTP server. Prevent Socket.io's
    // engine from destroying upgrades that do not target /socket.io.
    destroyUpgrade: false,
  });

  configureAiSessions(io);

  io.on("connection", (socket) => {
    logger.debug(`Socket connected: ${socket.id}`);

    registerRoomHandlers(io, socket);
    registerSignalingHandlers(io, socket);
    registerAudioHandlers(socket);
  });

  return io;
}
