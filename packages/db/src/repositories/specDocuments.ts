import type { Prisma } from "@prisma/client";
import { prisma } from "../client";

export interface UpsertSpecInput {
  roomId: string;
  markdownContent: string;
  jsonSpec: Prisma.InputJsonValue;
  designHtml?: string;
}

export const specDocumentRepository = {
  upsert(input: UpsertSpecInput) {
    return prisma.specDocument.upsert({
      where: { roomId: input.roomId },
      update: {
        markdownContent: input.markdownContent,
        jsonSpec: input.jsonSpec,
        ...(input.designHtml !== undefined
          ? { designHtml: input.designHtml }
          : {}),
      },
      create: {
        roomId: input.roomId,
        markdownContent: input.markdownContent,
        jsonSpec: input.jsonSpec,
        designHtml: input.designHtml ?? "",
      },
    });
  },

  upsertDesignHtml(roomId: string, designHtml: string) {
    return prisma.specDocument.upsert({
      where: { roomId },
      update: { designHtml },
      create: {
        roomId,
        markdownContent: "",
        designHtml,
      },
    });
  },

  findByRoomId(roomId: string) {
    return prisma.specDocument.findUnique({ where: { roomId } });
  },

  markdownByRoomId(roomId: string) {
    return prisma.specDocument.findUnique({
      where: { roomId },
      select: { markdownContent: true, updatedAt: true },
    });
  },
};

export type SpecDocumentRepository = typeof specDocumentRepository;
