import type { ParticipantRole } from "@prisma/client";
import { prisma } from "../client";

export interface CreateParticipantInput {
  roomId: string;
  name: string;
  role?: ParticipantRole;
}

export const participantRepository = {
  create(input: CreateParticipantInput) {
    return prisma.participant.create({
      data: {
        roomId: input.roomId,
        name: input.name,
        role: input.role ?? "HUMAN",
      },
    });
  },

  listByRoom(roomId: string) {
    return prisma.participant.findMany({
      where: { roomId },
      orderBy: { createdAt: "asc" },
    });
  },

  countByRoom(roomId: string) {
    return prisma.participant.count({ where: { roomId } });
  },

  deleteById(id: string) {
    return prisma.participant.delete({ where: { id } });
  },
};

export type ParticipantRepository = typeof participantRepository;
