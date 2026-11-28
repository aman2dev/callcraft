import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  callcraftPrisma?: PrismaClient;
};

/**
 * A single Prisma client per process. The global cache keeps Next.js hot
 * reloads (and tsx watch restarts in the same process) from exhausting the
 * PostgreSQL connection pool.
 */
export const prisma =
  globalForPrisma.callcraftPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.callcraftPrisma = prisma;
}

export type {
  Participant,
  Prisma,
  Room,
  RoomStatus,
  ParticipantRole,
  SpecDocument,
} from "@prisma/client";
