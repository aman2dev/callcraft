import type { Prisma, RoomStatus } from "@prisma/client";
import { prisma } from "../client";

export interface CreateRoomInput {
  id: string;
  title: string;
  initialSpec?: {
    markdownContent: string;
    jsonSpec: Prisma.InputJsonValue;
  };
}

export const roomRepository = {
  create(input: CreateRoomInput) {
    return prisma.room.create({
      data: {
        id: input.id,
        title: input.title,
        specDocument: input.initialSpec
          ? {
              create: {
                markdownContent: input.initialSpec.markdownContent,
                jsonSpec: input.initialSpec.jsonSpec,
              },
            }
          : undefined,
      },
    });
  },

  findById(id: string) {
    return prisma.room.findUnique({ where: { id } });
  },

  findDetail(id: string) {
    return prisma.room.findUnique({
      where: { id },
      include: {
        _count: { select: { participants: true } },
        specDocument: { select: { id: true, updatedAt: true } },
      },
    });
  },

  updateStatus(id: string, status: RoomStatus) {
    return prisma.room.update({ where: { id }, data: { status } });
  },

  listRecent(limit = 20) {
    return prisma.room.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        _count: { select: { participants: true } },
        specDocument: { select: { id: true, updatedAt: true } },
      },
    });
  },
};

export type RoomRepository = typeof roomRepository;
