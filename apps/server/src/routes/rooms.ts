import { Router } from "express";
import { z } from "zod";
import {
  createRoom,
  getRoomDetail,
  getSpecDocument,
} from "../services/roomService";
import { asyncHandler } from "../utils/asyncHandler";

const createRoomSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
});

export const roomsRouter: Router = Router();

roomsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = createRoomSchema.parse(req.body ?? {});
    const room = await createRoom(body.title);
    res.status(201).json({ room });
  }),
);

roomsRouter.get(
  "/:roomId",
  asyncHandler(async (req, res) => {
    const room = await getRoomDetail(req.params.roomId);

    if (!room) {
      res.status(404).json({ error: "Room not found" });
      return;
    }

    res.json({ room });
  }),
);

roomsRouter.get(
  "/:roomId/spec",
  asyncHandler(async (req, res) => {
    const spec = await getSpecDocument(req.params.roomId);

    if (!spec) {
      res.status(404).json({ error: "Spec document not found" });
      return;
    }

    res.json({ spec });
  }),
);

roomsRouter.get(
  "/:roomId/spec.md",
  asyncHandler(async (req, res) => {
    const spec = await getSpecDocument(req.params.roomId);

    if (!spec) {
      res.status(404).type("text/plain").send("Spec document not found");
      return;
    }

    res.type("text/markdown; charset=utf-8").send(spec.markdownContent);
  }),
);
