import type { NextFunction, Request, Response } from "express";
import { type ZodType } from "zod";
import { HttpErrors } from "../utils/errors.js";

export function validateBody<T>(schema: ZodType<T>) {
  return function bodyValidator(
    req: Request,
    _res: Response,
    next: NextFunction
  ): void {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      next(
        HttpErrors.badRequest(
          parsed.error.issues[0]?.message ?? "Invalid request body.",
          parsed.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          }))
        )
      );
      return;
    }
    req.body = parsed.data;
    next();
  };
}
