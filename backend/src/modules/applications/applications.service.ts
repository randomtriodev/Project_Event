import { createUserSupabaseClient } from "../../lib/supabase.js";
import type {
  ApplicationRow,
  ApplicationStatus,
  EventRow,
  JobRoleRow,
} from "../../types/marketplace.types.js";
import { getTodayKolkataIsoDate } from "../../utils/date.utils.js";
import { HttpErrors, mapDatabaseError } from "../../utils/errors.js";
import type { RecruiterApplicationsQueryInput } from "./applications.schema.js";

function getTodayIsoDate(): string {
  return getTodayKolkataIsoDate();
}

export async function submitWorkerApplication(
  workerId: string,
  accessToken: string,
  roleId: string,
  applicationMessage?: string | null
) {
  const client = createUserSupabaseClient(accessToken);

  const { data: role, error: roleErr } = await client
    .from("job_roles")
    .select(
      "id, required_workers, events!inner(id, status, event_date, event_name)"
    )
    .eq("id", roleId)
    .maybeSingle();

  if (roleErr) {
    throw mapDatabaseError(roleErr, "Failed to verify job role.");
  }

  if (!role) {
    throw HttpErrors.notFound("Job role not found or is not published.");
  }

  const typedRole = role as {
    id: string;
    required_workers: number;
    events: {
      id: string;
      status: string;
      event_date: string;
      event_name: string;
    };
  };

  if (typedRole.events.status !== "published") {
    throw HttpErrors.conflict(
      "Applications are only accepted for published events."
    );
  }

  if (typedRole.events.event_date < getTodayIsoDate()) {
    throw HttpErrors.conflict("Cannot apply to an event whose date has passed.");
  }

  const { data: created, error: insertErr } = await client
    .from("applications")
    .insert({
      job_role_id: roleId,
      worker_id: workerId,
      application_message: applicationMessage?.trim() || null,
      status: "pending",
    })
    .select("*")
    .single();

  if (insertErr || !created) {
    throw mapDatabaseError(insertErr, "Failed to submit application.");
  }

  return created;
}

export async function listWorkerApplications(
  workerId: string,
  accessToken: string
) {
  const client = createUserSupabaseClient(accessToken);

  const { data, error } = await client
    .from("applications")
    .select(
      "id, job_role_id, worker_id, application_message, status, applied_at, reviewed_at, updated_at, job_roles!inner(id, role_title, pay_amount, required_workers, events!inner(id, event_name, event_date, start_time, end_time, venue_name, city, status))"
    )
    .eq("worker_id", workerId)
    .order("applied_at", { ascending: false });

  if (error) {
    throw mapDatabaseError(error, "Failed to load your applications.");
  }

  type JoinedApplicationRow = ApplicationRow & {
    job_roles: Pick<
      JobRoleRow,
      "id" | "role_title" | "pay_amount" | "required_workers"
    > & {
      events: Pick<
        EventRow,
        | "id"
        | "event_name"
        | "event_date"
        | "start_time"
        | "end_time"
        | "venue_name"
        | "city"
        | "status"
      >;
    };
  };

  return ((data ?? []) as JoinedApplicationRow[]).map((row) => ({
    id: row.id,
    job_role_id: row.job_role_id,
    status: row.status,
    application_message: row.application_message,
    applied_at: row.applied_at,
    reviewed_at: row.reviewed_at,
    role_title: row.job_roles.role_title,
    pay_amount: Number(row.job_roles.pay_amount),
    event_id: row.job_roles.events.id,
    event_name: row.job_roles.events.event_name,
    event_date: row.job_roles.events.event_date,
    start_time: row.job_roles.events.start_time,
    end_time: row.job_roles.events.end_time,
    venue_name: row.job_roles.events.venue_name,
    city: row.job_roles.events.city,
    event_status: row.job_roles.events.status,
  }));
}

export async function withdrawWorkerApplication(
  workerId: string,
  accessToken: string,
  applicationId: string
) {
  const client = createUserSupabaseClient(accessToken);

  const { data: existing, error: fetchErr } = await client
    .from("applications")
    .select("id, worker_id, status")
    .eq("id", applicationId)
    .eq("worker_id", workerId)
    .maybeSingle();

  if (fetchErr) {
    throw mapDatabaseError(fetchErr, "Failed to verify application.");
  }

  if (!existing) {
    throw HttpErrors.notFound("Application not found.");
  }

  if (existing.status !== "pending") {
    throw HttpErrors.conflict(
      `Only pending applications can be withdrawn (current status: ${existing.status}).`
    );
  }

  const { data: updated, error: updateErr } = await client
    .from("applications")
    .update({ status: "withdrawn" })
    .eq("id", applicationId)
    .eq("worker_id", workerId)
    .select("*")
    .single();

  if (updateErr || !updated) {
    throw mapDatabaseError(updateErr, "Failed to withdraw application.");
  }

  return updated;
}

export interface RecruiterRoleApplicant {
  application_id: string;
  worker_id: string;
  worker_name: string;
  worker_location: string;
  worker_age: number;
  application_message: string | null;
  status: ApplicationStatus;
  applied_at: string;
  reviewed_at: string | null;
}

export interface RecruiterRoleApplicationGroup {
  job_role_id: string;
  role_title: string;
  required_workers: number;
  pay_amount: number;
  event_id: string;
  event_name: string;
  event_date: string;
  approved_count: number;
  applicants: RecruiterRoleApplicant[];
}

export async function listRecruiterApplicationsGrouped(
  accessToken: string,
  filters: RecruiterApplicationsQueryInput
): Promise<RecruiterRoleApplicationGroup[]> {
  const client = createUserSupabaseClient(accessToken);

  const { data, error } = await client.rpc("get_recruiter_applications", {
    p_event_id: filters.eventId ?? null,
    p_status: filters.status ?? null,
  });

  if (error) {
    throw mapDatabaseError(error, "Failed to load applications.");
  }

  const rows = data ?? [];
  const roleIds = Array.from(new Set(rows.map((r) => r.job_role_id)));
  const approvedCountByRole = new Map<string, number>();

  if (roleIds.length > 0) {
    const { data: counts } = await client.rpc("get_job_role_vacancy_counts", {
      p_role_ids: roleIds,
    });
    for (const c of counts ?? []) {
      approvedCountByRole.set(c.job_role_id, Number(c.approved_count ?? 0));
    }
  }

  const groups = new Map<string, RecruiterRoleApplicationGroup>();
  for (const row of rows) {
    let group = groups.get(row.job_role_id);
    if (!group) {
      group = {
        job_role_id: row.job_role_id,
        role_title: row.role_title,
        required_workers: row.required_workers,
        pay_amount: Number(row.pay_amount),
        event_id: row.event_id,
        event_name: row.event_name,
        event_date: row.event_date,
        approved_count: approvedCountByRole.get(row.job_role_id) ?? 0,
        applicants: [],
      };
      groups.set(row.job_role_id, group);
    }

    group.applicants.push({
      application_id: row.application_id,
      worker_id: row.worker_id,
      worker_name: row.worker_name,
      worker_location: row.worker_location,
      worker_age: row.worker_age,
      application_message: row.application_message,
      status: row.status,
      applied_at: row.applied_at,
      reviewed_at: row.reviewed_at,
    });
  }

  return Array.from(groups.values());
}

export async function approveRecruiterApplication(
  accessToken: string,
  applicationId: string
) {
  const client = createUserSupabaseClient(accessToken);

  const { data, error } = await client.rpc("approve_job_application", {
    p_application_id: applicationId,
  });

  if (error || !data) {
    throw mapDatabaseError(error, "Failed to approve application.");
  }

  return data;
}

export async function rejectRecruiterApplication(
  accessToken: string,
  applicationId: string
) {
  const client = createUserSupabaseClient(accessToken);

  const { data, error } = await client.rpc("reject_job_application", {
    p_application_id: applicationId,
  });

  if (error || !data) {
    throw mapDatabaseError(error, "Failed to reject application.");
  }

  return data;
}
