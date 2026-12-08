import {
  createAnonSupabaseClient,
  createUserSupabaseClient,
} from "../../lib/supabase.js";
import type { EventRow, JobRoleRow } from "../../types/marketplace.types.js";
import { HttpErrors, mapDatabaseError } from "../../utils/errors.js";
import type { CreateJobRoleInput, UpdateJobRoleInput } from "./jobs.schema.js";

export async function getPublishedJobRoleDetail(
  roleId: string,
  accessToken?: string
) {
  const client = accessToken
    ? createUserSupabaseClient(accessToken)
    : createAnonSupabaseClient();

  const { data: role, error } = await client
    .from("job_roles")
    .select(
      "*, events!inner(id, event_name, description, event_category, venue_name, address, city, district, state, latitude, longitude, event_date, start_time, end_time, event_image_path, status, created_at, updated_at)"
    )
    .eq("id", roleId)
    .eq("events.status", "published")
    .maybeSingle();

  if (error) {
    throw mapDatabaseError(error, "Failed to load job details.");
  }

  if (!role) {
    throw HttpErrors.notFound("Published job role not found.");
  }

  const { data: vacancyRows } = await client.rpc("get_job_role_vacancy_counts", {
    p_role_ids: [roleId],
  });

  const approvedCount = Number(vacancyRows?.[0]?.approved_count ?? 0);
  const typedRole = role as JobRoleRow & {
    events: Omit<EventRow, "recruiter_id">;
  };

  return {
    id: typedRole.id,
    event_id: typedRole.event_id,
    role_title: typedRole.role_title,
    role_description: typedRole.role_description,
    required_workers: typedRole.required_workers,
    pay_amount: Number(typedRole.pay_amount),
    skills_required: typedRole.skills_required ?? [],
    approved_count: approvedCount,
    remaining_vacancies: Math.max(0, typedRole.required_workers - approvedCount),
    created_at: typedRole.created_at,
    updated_at: typedRole.updated_at,
    event: typedRole.events,
  };
}

export async function addJobRoleToOwnedEvent(
  recruiterId: string,
  accessToken: string,
  eventId: string,
  input: CreateJobRoleInput
) {
  const client = createUserSupabaseClient(accessToken);

  const { data: event, error: eventErr } = await client
    .from("events")
    .select("id, recruiter_id, status")
    .eq("id", eventId)
    .eq("recruiter_id", recruiterId)
    .maybeSingle();

  if (eventErr) {
    throw mapDatabaseError(eventErr, "Failed to verify event ownership.");
  }
  if (!event) {
    throw HttpErrors.notFound("Event not found or access denied.");
  }
  if (event.status === "cancelled" || event.status === "completed") {
    throw HttpErrors.conflict(
      `Cannot add job roles to a ${event.status} event.`
    );
  }

  const { data: created, error } = await client
    .from("job_roles")
    .insert({
      event_id: eventId,
      role_title: input.roleTitle,
      role_description: input.roleDescription ?? null,
      required_workers: input.requiredWorkers,
      pay_amount: input.payAmount,
      skills_required: input.skillsRequired ?? [],
    })
    .select("*")
    .single();

  if (error || !created) {
    throw mapDatabaseError(error, "Failed to add job role.");
  }

  return {
    ...created,
    pay_amount: Number(created.pay_amount),
  };
}

export async function updateOwnedJobRole(
  recruiterId: string,
  accessToken: string,
  roleId: string,
  input: UpdateJobRoleInput
) {
  const client = createUserSupabaseClient(accessToken);

  const { data: role, error: roleErr } = await client
    .from("job_roles")
    .select("*, events!inner(id, recruiter_id, status)")
    .eq("id", roleId)
    .eq("events.recruiter_id", recruiterId)
    .maybeSingle();

  if (roleErr) {
    throw mapDatabaseError(roleErr, "Failed to verify job role ownership.");
  }
  if (!role) {
    throw HttpErrors.notFound("Job role not found or access denied.");
  }

  const typedRole = role as JobRoleRow & {
    events: { id: string; recruiter_id: string; status: string };
  };

  if (
    typedRole.events.status === "cancelled" ||
    typedRole.events.status === "completed"
  ) {
    throw HttpErrors.conflict(
      `Cannot modify job roles for a ${typedRole.events.status} event.`
    );
  }

  const { data: existingApps, error: appsErr } = await client
    .from("applications")
    .select("id, status")
    .eq("job_role_id", roleId);

  if (appsErr) {
    throw mapDatabaseError(appsErr, "Failed to verify existing applications.");
  }

  const totalApps = (existingApps ?? []).length;
  const approvedApps = (existingApps ?? []).filter(
    (a) => a.status === "approved"
  ).length;

  if (
    input.requiredWorkers !== undefined &&
    input.requiredWorkers < approvedApps
  ) {
    throw HttpErrors.conflict(
      `Cannot reduce required workers below already approved count (${approvedApps}).`
    );
  }

  if (totalApps > 0) {
    if (
      input.payAmount !== undefined &&
      input.payAmount < Number(typedRole.pay_amount)
    ) {
      throw HttpErrors.conflict(
        "Pay amount cannot be lowered after workers have already applied."
      );
    }
    if (
      input.roleTitle !== undefined &&
      input.roleTitle.trim() !== typedRole.role_title
    ) {
      throw HttpErrors.conflict(
        "Role title cannot be changed after workers have already applied."
      );
    }
  }

  const { data: updated, error: updateErr } = await client
    .from("job_roles")
    .update({
      ...(input.roleTitle !== undefined ? { role_title: input.roleTitle } : {}),
      ...(input.roleDescription !== undefined
        ? { role_description: input.roleDescription }
        : {}),
      ...(input.requiredWorkers !== undefined
        ? { required_workers: input.requiredWorkers }
        : {}),
      ...(input.payAmount !== undefined ? { pay_amount: input.payAmount } : {}),
      ...(input.skillsRequired !== undefined
        ? { skills_required: input.skillsRequired }
        : {}),
    })
    .eq("id", roleId)
    .select("*")
    .single();

  if (updateErr || !updated) {
    throw mapDatabaseError(updateErr, "Failed to update job role.");
  }

  return {
    ...updated,
    pay_amount: Number(updated.pay_amount),
  };
}

export async function deleteOwnedJobRole(
  recruiterId: string,
  accessToken: string,
  roleId: string
) {
  const client = createUserSupabaseClient(accessToken);

  const { data: role, error: roleErr } = await client
    .from("job_roles")
    .select("id, event_id, events!inner(id, recruiter_id, status)")
    .eq("id", roleId)
    .eq("events.recruiter_id", recruiterId)
    .maybeSingle();

  if (roleErr) {
    throw mapDatabaseError(roleErr, "Failed to verify job role ownership.");
  }
  if (!role) {
    throw HttpErrors.notFound("Job role not found or access denied.");
  }

  const typedRole = role as {
    id: string;
    event_id: string;
    events: { id: string; recruiter_id: string; status: string };
  };

  if (typedRole.events.status === "published") {
    const { count } = await client
      .from("job_roles")
      .select("id", { count: "exact", head: true })
      .eq("event_id", typedRole.event_id);

    if ((count ?? 0) <= 1) {
      throw HttpErrors.badRequest(
        "A published event must keep at least one job role."
      );
    }
  }

  const { count: appCount, error: appErr } = await client
    .from("applications")
    .select("id", { count: "exact", head: true })
    .eq("job_role_id", roleId);

  if (appErr) {
    throw mapDatabaseError(appErr, "Failed to check existing applications.");
  }
  if ((appCount ?? 0) > 0) {
    throw HttpErrors.conflict(
      "Cannot delete a job role that already has worker applications."
    );
  }

  const { error: deleteErr } = await client
    .from("job_roles")
    .delete()
    .eq("id", roleId);

  if (deleteErr) {
    throw mapDatabaseError(deleteErr, "Failed to delete job role.");
  }

  return { deletedId: roleId };
}
