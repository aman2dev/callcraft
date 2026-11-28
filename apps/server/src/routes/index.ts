import { Router } from "express";
import { roomsRouter } from "./rooms";

export const apiRouter: Router = Router();

apiRouter.get("/", (_req, res) => {
  res.json({
    name: "CallCraft API",
    version: "0.1.0",
    endpoints: [
      "POST /api/rooms",
      "GET /api/rooms/:roomId",
      "GET /api/rooms/:roomId/spec",
      "GET /api/rooms/:roomId/spec.md",
    ],
  });
});

apiRouter.use("/rooms", roomsRouter);
