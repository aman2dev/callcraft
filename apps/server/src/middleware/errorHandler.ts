import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { logger } from "../config/logger";

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: "Not found",
    path: req.path,
  });
}

export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (error instanceof ZodError) {
    res.status(400).json({
      error: "Invalid request",
      details: error.flatten().fieldErrors,
    });
    return;
  }

  logger.error(`Unhandled error on ${req.method} ${req.path}`, error);

  res.status(500).json({
    error: "Internal server error",
  });
}
