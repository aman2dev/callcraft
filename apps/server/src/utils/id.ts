import { randomBytes } from "node:crypto";

/**
 * Short, URL-safe room ids (8 hex characters). Collisions are handled by the
 * room service, which retries on a unique-constraint error.
 */
export function generateRoomId(): string {
  return randomBytes(4).toString("hex");
}
