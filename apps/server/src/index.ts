// Load and validate environment variables before any other module reads them.
import { env } from "./config/env";
import { createServer } from "node:http";
import { prisma } from "@callcraft/db";
import { createApp } from "./app";
import { logger } from "./config/logger";
import { createSocketServer } from "./sockets";
import { attachAudioWebSocket } from "./sockets/audioSocket";

const app = createApp();
const httpServer = createServer(app);
const io = createSocketServer(httpServer);
const audioWss = attachAudioWebSocket(httpServer);

httpServer.listen(env.PORT, () => {
  logger.info(
    `CallCraft server listening on http://localhost:${env.PORT}`,
  );
  logger.info(`Allowed browser origins: ${env.CLIENT_ORIGINS.join(", ")}`);
});

let shuttingDown = false;

function shutdown(signal: string): void {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;
  logger.info(`Received ${signal}. Shutting down...`);

  audioWss.close();
  io.close(() => {
    void prisma
      .$disconnect()
      .catch((error: unknown) => {
        logger.error("Failed to disconnect Prisma", error);
      })
      .finally(() => {
        process.exit(0);
      });
  });

  setTimeout(() => {
    logger.warn("Forced shutdown after timeout");
    process.exit(1);
  }, 5_000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
