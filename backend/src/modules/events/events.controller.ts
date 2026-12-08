import type { Request, Response } from "express";
import { HttpErrors } from "../../utils/errors.js";
import {
  cancelEventBodySchema,
  discoveryQuerySchema,
  uuidParamSchema,
} from "./events.schema.js";
import {
  cancelRecruiterEvent,
  completeRecruiterEvent,
  createRecruiterEvent,
  getPublishedEventById,
  getRecruiterEventById,
  listPublishedEvents,
  listRecruiterEventsWithSummary,
  publishRecruiterEvent,
  updateRecruiterEvent,
} from "./events.service.js";

export async function handleListPublishedEvents(req: Request, res: Response) {
  const parsed = discoveryQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    throw HttpErrors.badRequest(
      parsed.error.issues[0]?.message ?? "Invalid event filter parameters."
    );
  }

  const accessToken = req.headers.authorization?.startsWith("Bearer ")
    ? req.headers.authorization.slice("Bearer ".length).trim()
    : undefined;

  const result = await listPublishedEvents(parsed.data, accessToken);
  res.json({ success: true, data: result });
}

export async function handleGetPublishedEvent(req: Request, res: Response) {
  const parsed = uuidParamSchema.safeParse(req.params);
  if (!parsed.success) {
    throw HttpErrors.badRequest(
      parsed.error.issues[0]?.message ?? "Invalid event ID."
    );
  }

  const accessToken = req.headers.authorization?.startsWith("Bearer ")
    ? req.headers.authorization.slice("Bearer ".length).trim()
    : undefined;

  const event = await getPublishedEventById(parsed.data.eventId, accessToken);
  res.json({ success: true, data: event });
}

export async function handleListRecruiterEvents(req: Request, res: Response) {
  const auth = req.auth!;
  const result = await listRecruiterEventsWithSummary(
    auth.userId,
    auth.accessToken
  );
  res.json({ success: true, data: result });
}

export async function handleGetRecruiterEvent(req: Request, res: Response) {
  const auth = req.auth!;
  const parsed = uuidParamSchema.safeParse(req.params);
  if (!parsed.success) {
    throw HttpErrors.badRequest(
      parsed.error.issues[0]?.message ?? "Invalid event ID."
    );
  }

  const event = await getRecruiterEventById(
    auth.userId,
    auth.accessToken,
    parsed.data.eventId
  );
  res.json({ success: true, data: event });
}

export async function handleCreateEvent(req: Request, res: Response) {
  const auth = req.auth!;
  const created = await createRecruiterEvent(
    auth.userId,
    auth.accessToken,
    req.body
  );
  res.status(201).json({ success: true, data: created });
}

export async function handleUpdateEvent(req: Request, res: Response) {
  const auth = req.auth!;
  const parsed = uuidParamSchema.safeParse(req.params);
  if (!parsed.success) {
    throw HttpErrors.badRequest(
      parsed.error.issues[0]?.message ?? "Invalid event ID."
    );
  }

  const updated = await updateRecruiterEvent(
    auth.userId,
    auth.accessToken,
    parsed.data.eventId,
    req.body
  );
  res.json({ success: true, data: updated });
}

export async function handlePublishEvent(req: Request, res: Response) {
  const auth = req.auth!;
  const parsed = uuidParamSchema.safeParse(req.params);
  if (!parsed.success) {
    throw HttpErrors.badRequest(
      parsed.error.issues[0]?.message ?? "Invalid event ID."
    );
  }

  const published = await publishRecruiterEvent(
    auth.userId,
    auth.accessToken,
    parsed.data.eventId
  );
  res.json({ success: true, data: published });
}

export async function handleCancelEvent(req: Request, res: Response) {
  const auth = req.auth!;
  const parsed = uuidParamSchema.safeParse(req.params);
  if (!parsed.success) {
    throw HttpErrors.badRequest(
      parsed.error.issues[0]?.message ?? "Invalid event ID."
    );
  }

  const bodyParsed = cancelEventBodySchema.safeParse(req.body ?? {});
  const reason = bodyParsed.success ? bodyParsed.data.reason : undefined;

  const cancelled = await cancelRecruiterEvent(
    auth.userId,
    auth.accessToken,
    parsed.data.eventId,
    reason
  );
  res.json({ success: true, data: cancelled });
}

export async function handleCompleteEvent(req: Request, res: Response) {
  const auth = req.auth!;
  const parsed = uuidParamSchema.safeParse(req.params);
  if (!parsed.success) {
    throw HttpErrors.badRequest(
      parsed.error.issues[0]?.message ?? "Invalid event ID."
    );
  }

  const completed = await completeRecruiterEvent(
    auth.userId,
    auth.accessToken,
    parsed.data.eventId
  );
  res.json({ success: true, data: completed });
}
