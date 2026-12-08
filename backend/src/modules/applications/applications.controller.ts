import type { Request, Response } from "express";
import { HttpErrors } from "../../utils/errors.js";
import {
  applicationIdParamSchema,
  recruiterApplicationsQuerySchema,
  roleIdParamSchema,
} from "./applications.schema.js";
import {
  approveRecruiterApplication,
  listRecruiterApplicationsGrouped,
  listWorkerApplications,
  rejectRecruiterApplication,
  submitWorkerApplication,
  withdrawWorkerApplication,
} from "./applications.service.js";

export async function handleSubmitApplication(req: Request, res: Response) {
  const auth = req.auth!;
  const parsed = roleIdParamSchema.safeParse(req.params);
  if (!parsed.success) {
    throw HttpErrors.badRequest(
      parsed.error.issues[0]?.message ?? "Invalid job role ID."
    );
  }

  const application = await submitWorkerApplication(
    auth.userId,
    auth.accessToken,
    parsed.data.roleId,
    req.body.applicationMessage
  );
  res.status(201).json({ success: true, data: application });
}

export async function handleListWorkerApplications(
  req: Request,
  res: Response
) {
  const auth = req.auth!;
  const items = await listWorkerApplications(auth.userId, auth.accessToken);
  res.json({ success: true, data: items });
}

export async function handleWithdrawApplication(req: Request, res: Response) {
  const auth = req.auth!;
  const parsed = applicationIdParamSchema.safeParse(req.params);
  if (!parsed.success) {
    throw HttpErrors.badRequest(
      parsed.error.issues[0]?.message ?? "Invalid application ID."
    );
  }

  const updated = await withdrawWorkerApplication(
    auth.userId,
    auth.accessToken,
    parsed.data.applicationId
  );
  res.json({ success: true, data: updated });
}

export async function handleListRecruiterApplications(
  req: Request,
  res: Response
) {
  const auth = req.auth!;
  const parsed = recruiterApplicationsQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    throw HttpErrors.badRequest(
      parsed.error.issues[0]?.message ?? "Invalid application query filters."
    );
  }

  const groups = await listRecruiterApplicationsGrouped(
    auth.accessToken,
    parsed.data
  );
  res.json({ success: true, data: groups });
}

export async function handleApproveApplication(req: Request, res: Response) {
  const auth = req.auth!;
  const parsed = applicationIdParamSchema.safeParse(req.params);
  if (!parsed.success) {
    throw HttpErrors.badRequest(
      parsed.error.issues[0]?.message ?? "Invalid application ID."
    );
  }

  const updated = await approveRecruiterApplication(
    auth.accessToken,
    parsed.data.applicationId
  );
  res.json({ success: true, data: updated });
}

export async function handleRejectApplication(req: Request, res: Response) {
  const auth = req.auth!;
  const parsed = applicationIdParamSchema.safeParse(req.params);
  if (!parsed.success) {
    throw HttpErrors.badRequest(
      parsed.error.issues[0]?.message ?? "Invalid application ID."
    );
  }

  const updated = await rejectRecruiterApplication(
    auth.accessToken,
    parsed.data.applicationId
  );
  res.json({ success: true, data: updated });
}
