import type { Request, Response } from "express";
import { HttpErrors } from "../../utils/errors.js";
import { eventIdParamSchema, roleIdParamSchema } from "./jobs.schema.js";
import {
  addJobRoleToOwnedEvent,
  deleteOwnedJobRole,
  getPublishedJobRoleDetail,
  updateOwnedJobRole,
} from "./jobs.service.js";

export async function handleGetPublishedJobRole(req: Request, res: Response) {
  const parsed = roleIdParamSchema.safeParse(req.params);
  if (!parsed.success) {
    throw HttpErrors.badRequest(
      parsed.error.issues[0]?.message ?? "Invalid job role ID."
    );
  }

  const accessToken = req.headers.authorization?.startsWith("Bearer ")
    ? req.headers.authorization.slice("Bearer ".length).trim()
    : undefined;

  const job = await getPublishedJobRoleDetail(parsed.data.roleId, accessToken);
  res.json({ success: true, data: job });
}

export async function handleAddJobRole(req: Request, res: Response) {
  const auth = req.auth!;
  const parsed = eventIdParamSchema.safeParse(req.params);
  if (!parsed.success) {
    throw HttpErrors.badRequest(
      parsed.error.issues[0]?.message ?? "Invalid event ID."
    );
  }

  const role = await addJobRoleToOwnedEvent(
    auth.userId,
    auth.accessToken,
    parsed.data.eventId,
    req.body
  );
  res.status(201).json({ success: true, data: role });
}

export async function handleUpdateJobRole(req: Request, res: Response) {
  const auth = req.auth!;
  const parsed = roleIdParamSchema.safeParse(req.params);
  if (!parsed.success) {
    throw HttpErrors.badRequest(
      parsed.error.issues[0]?.message ?? "Invalid job role ID."
    );
  }

  const role = await updateOwnedJobRole(
    auth.userId,
    auth.accessToken,
    parsed.data.roleId,
    req.body
  );
  res.json({ success: true, data: role });
}

export async function handleDeleteJobRole(req: Request, res: Response) {
  const auth = req.auth!;
  const parsed = roleIdParamSchema.safeParse(req.params);
  if (!parsed.success) {
    throw HttpErrors.badRequest(
      parsed.error.issues[0]?.message ?? "Invalid job role ID."
    );
  }

  const result = await deleteOwnedJobRole(
    auth.userId,
    auth.accessToken,
    parsed.data.roleId
  );
  res.json({ success: true, data: result });
}
