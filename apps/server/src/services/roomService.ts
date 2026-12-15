import {
  isUniqueConstraintError,
  roomRepository,
  specDocumentRepository,
} from "@callcraft/db";
import type { Prisma } from "@callcraft/db";
import {
  createEmptyWebsiteSpec,
  renderSpecMarkdown,
  type RoomDetail,
  type RoomSummary,
  type SpecDocumentPayload,
  type WebsiteSpec,
} from "@callcraft/shared";
import { generateRoomId } from "../utils/id";

const DEFAULT_TITLE = "Untitled voice room";
const MAX_ROOM_ID_ATTEMPTS = 5;

type RoomRecord = {
  id: string;
  title: string;
  status: "ACTIVE" | "ENDED";
  createdAt: Date;
};

export function toRoomSummary(room: RoomRecord): RoomSummary {
  return {
    id: room.id,
    title: room.title,
    status: room.status,
    createdAt: room.createdAt.toISOString(),
  };
}

export async function createRoom(inputTitle?: string): Promise<RoomSummary> {
  const title = inputTitle?.trim() || DEFAULT_TITLE;
  const spec = createEmptyWebsiteSpec(title);
  const markdown = renderSpecMarkdown(spec);

  for (let attempt = 0; attempt < MAX_ROOM_ID_ATTEMPTS; attempt += 1) {
    const id = generateRoomId();

    try {
      const room = await roomRepository.create({
        id,
        title,
        initialSpec: {
          markdownContent: markdown,
          jsonSpec: spec as unknown as Prisma.InputJsonValue,
        },
      });

      return toRoomSummary(room);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        continue;
      }
      throw error;
    }
  }

  throw new Error("Could not allocate a unique room id");
}

export async function getRoomDetail(
  roomId: string,
): Promise<RoomDetail | null> {
  const room = await roomRepository.findDetail(roomId);

  if (!room) {
    return null;
  }

  return {
    ...toRoomSummary(room),
    participantCount: room._count.participants,
    hasSpec: Boolean(room.specDocument),
  };
}

export async function getRoomSummary(
  roomId: string,
): Promise<RoomSummary | null> {
  const room = await roomRepository.findById(roomId);
  return room ? toRoomSummary(room) : null;
}

export async function getSpecDocument(
  roomId: string,
): Promise<SpecDocumentPayload | null> {
  const spec = await specDocumentRepository.findByRoomId(roomId);

  if (!spec) {
    return null;
  }

  return {
    roomId: spec.roomId,
    markdownContent: spec.markdownContent,
    jsonSpec:
      (spec.jsonSpec as unknown as WebsiteSpec | null) ?? null,
    designHtml: spec.designHtml,
    updatedAt: spec.updatedAt.toISOString(),
  };
}

export async function persistSpecDocument(
  roomId: string,
  markdown: string,
  jsonSpec: WebsiteSpec,
): Promise<void> {
  await specDocumentRepository.upsert({
    roomId,
    markdownContent: markdown,
    jsonSpec: jsonSpec as unknown as Prisma.InputJsonValue,
  });
}

export async function persistDesignHtml(
  roomId: string,
  designHtml: string,
): Promise<void> {
  await specDocumentRepository.upsertDesignHtml(roomId, designHtml);
}
