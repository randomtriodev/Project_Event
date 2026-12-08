import {
  createAnonSupabaseClient,
  createUserSupabaseClient,
} from "../../lib/supabase.js";
import type { EventRow, JobRoleRow } from "../../types/marketplace.types.js";
import {
  calculateHaversineKm,
  getTodayKolkataIsoDate,
} from "../../utils/date.utils.js";
import { HttpErrors, mapDatabaseError } from "../../utils/errors.js";
import {
  isTimeAfter,
  type CreateEventInput,
  type DiscoveryQueryInput,
  type UpdateEventInput,
} from "./events.schema.js";

export interface EnrichedJobRole extends JobRoleRow {
  approved_count: number;
  remaining_vacancies: number;
}

export interface EventWithRoles extends Omit<EventRow, "recruiter_id"> {
  job_roles: EnrichedJobRole[];
  distance_km?: number | null;
}

function matchesPreferredTime(
  startTime: string,
  preferred?: "morning" | "afternoon" | "evening" | "night",
  timeStart?: string,
  timeEnd?: string
): boolean {
  const hhmm = startTime.slice(0, 5);
  if (timeStart && hhmm < timeStart.slice(0, 5)) return false;
  if (timeEnd && hhmm > timeEnd.slice(0, 5)) return false;
  if (!preferred) return true;

  if (preferred === "morning") return hhmm >= "05:00" && hhmm < "12:00";
  if (preferred === "afternoon") return hhmm >= "12:00" && hhmm < "17:00";
  if (preferred === "evening") return hhmm >= "17:00" && hhmm < "21:00";
  return hhmm >= "21:00" || hhmm < "05:00";
}

async function fetchVacancyCountMap(
  roleIds: string[],
  accessToken?: string
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (roleIds.length === 0) return counts;

  const client = accessToken
    ? createUserSupabaseClient(accessToken)
    : createAnonSupabaseClient();

  const { data, error } = await client.rpc("get_job_role_vacancy_counts", {
    p_role_ids: roleIds,
  });

  if (error || !data) {
    return counts;
  }

  for (const row of data) {
    counts.set(row.job_role_id, Number(row.approved_count ?? 0));
  }
  return counts;
}

function enrichRoles(
  roles: JobRoleRow[],
  vacancyMap: Map<string, number>
): EnrichedJobRole[] {
  return roles.map((role) => {
    const approved = vacancyMap.get(role.id) ?? 0;
    return {
      ...role,
      pay_amount: Number(role.pay_amount),
      approved_count: approved,
      remaining_vacancies: Math.max(0, role.required_workers - approved),
    };
  });
}

export async function listPublishedEvents(
  filters: DiscoveryQueryInput,
  accessToken?: string
) {
  const client = accessToken
    ? createUserSupabaseClient(accessToken)
    : createAnonSupabaseClient();

  const todayIst = getTodayKolkataIsoDate();

  let query = client
    .from("events")
    .select(
      "id, event_name, description, event_category, venue_name, address, city, district, state, latitude, longitude, event_date, start_time, end_time, event_image_path, status, change_revision, last_change_summary, last_changed_at, cancelled_at, cancellation_reason, created_at, updated_at, job_roles(*)"
    )
    .eq("status", "published")
    .gte("event_date", todayIst);

  if (filters.city) {
    query = query.ilike("city", `%${filters.city}%`);
  }
  if (filters.district) {
    query = query.ilike("district", `%${filters.district}%`);
  }
  if (filters.eventCategory) {
    query = query.ilike("event_category", `%${filters.eventCategory}%`);
  }
  if (filters.eventDate) {
    query = query.eq("event_date", filters.eventDate);
  } else {
    if (filters.startDate) {
      query = query.gte("event_date", filters.startDate);
    }
    if (filters.endDate) {
      query = query.lte("event_date", filters.endDate);
    }
  }

  const { data, error } = await query;
  if (error) {
    throw mapDatabaseError(error, "Failed to load published events.");
  }

  const rows = (data ?? []) as Array<
    Omit<EventRow, "recruiter_id"> & { job_roles: JobRoleRow[] }
  >;

  const searchLower = filters.search?.toLowerCase();
  const roleTitleLower = filters.roleTitle?.toLowerCase();
  const hasOrigin =
    filters.lat !== undefined &&
    filters.lng !== undefined &&
    Number.isFinite(filters.lat) &&
    Number.isFinite(filters.lng);

  const filteredEvents = rows
    .map((event) => {
      if (
        !matchesPreferredTime(
          event.start_time,
          filters.preferredTime,
          filters.timeStart,
          filters.timeEnd
        )
      ) {
        return null;
      }

      let distanceKm: number | null = null;
      if (
        hasOrigin &&
        event.latitude !== null &&
        event.longitude !== null
      ) {
        distanceKm = Number(
          calculateHaversineKm(
            filters.lat!,
            filters.lng!,
            event.latitude,
            event.longitude
          ).toFixed(1)
        );
        if (
          filters.radiusKm !== undefined &&
          distanceKm > filters.radiusKm
        ) {
          return null;
        }
      } else if (filters.radiusKm !== undefined && hasOrigin) {
        return null;
      }

      const matchingRoles = (event.job_roles ?? []).filter((role) => {
        if (
          roleTitleLower &&
          !role.role_title.toLowerCase().includes(roleTitleLower)
        ) {
          return false;
        }
        const pay = Number(role.pay_amount);
        if (filters.minPay !== undefined && pay < filters.minPay) {
          return false;
        }
        if (filters.maxPay !== undefined && pay > filters.maxPay) {
          return false;
        }
        return true;
      });

      if (matchingRoles.length === 0) {
        return null;
      }

      if (searchLower) {
        const eventMatches =
          event.event_name.toLowerCase().includes(searchLower) ||
          event.city.toLowerCase().includes(searchLower) ||
          (event.district ?? "").toLowerCase().includes(searchLower) ||
          (event.venue_name ?? "").toLowerCase().includes(searchLower) ||
          event.address.toLowerCase().includes(searchLower) ||
          (event.event_category ?? "").toLowerCase().includes(searchLower);

        const roleMatches = matchingRoles.some((r) =>
          r.role_title.toLowerCase().includes(searchLower)
        );

        if (!eventMatches && !roleMatches) {
          return null;
        }

        return {
          ...event,
          distance_km: distanceKm,
          job_roles: eventMatches
            ? matchingRoles
            : matchingRoles.filter((r) =>
                r.role_title.toLowerCase().includes(searchLower)
              ),
        };
      }

      return {
        ...event,
        distance_km: distanceKm,
        job_roles: matchingRoles,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  // Server-side sort order
  const maxRolePay = (roles: JobRoleRow[]) =>
    Math.max(...roles.map((r) => Number(r.pay_amount)));
  const minRolePay = (roles: JobRoleRow[]) =>
    Math.min(...roles.map((r) => Number(r.pay_amount)));

  filteredEvents.sort((a, b) => {
    switch (filters.sortBy) {
      case "date_desc":
        return b.event_date.localeCompare(a.event_date);
      case "pay_desc":
        return maxRolePay(b.job_roles) - maxRolePay(a.job_roles);
      case "pay_asc":
        return minRolePay(a.job_roles) - minRolePay(b.job_roles);
      case "recent":
        return b.created_at.localeCompare(a.created_at);
      case "nearest": {
        const da = a.distance_km ?? Number.MAX_SAFE_INTEGER;
        const db = b.distance_km ?? Number.MAX_SAFE_INTEGER;
        return da - db;
      }
      case "date_asc":
      default:
        return (
          a.event_date.localeCompare(b.event_date) ||
          a.start_time.localeCompare(b.start_time)
        );
    }
  });

  const total = filteredEvents.length;
  const totalPages = Math.max(1, Math.ceil(total / filters.limit));
  const offset = (filters.page - 1) * filters.limit;
  const pagedEvents = filteredEvents.slice(offset, offset + filters.limit);

  const allRoleIds = pagedEvents.flatMap((e) => e.job_roles.map((r) => r.id));
  const vacancyMap = await fetchVacancyCountMap(allRoleIds, accessToken);

  const items: EventWithRoles[] = pagedEvents.map((event) => ({
    ...event,
    job_roles: enrichRoles(event.job_roles, vacancyMap),
  }));

  // Return unique custom + standard role titles present in published events
  const roleCatalog = Array.from(
    new Set(
      rows.flatMap((ev) => (ev.job_roles ?? []).map((r) => r.role_title.trim()))
    )
  ).sort();

  return {
    items,
    availableRoles: roleCatalog,
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages,
    },
  };
}

export async function getPublishedEventById(
  eventId: string,
  accessToken?: string
): Promise<EventWithRoles> {
  const client = accessToken
    ? createUserSupabaseClient(accessToken)
    : createAnonSupabaseClient();

  const { data, error } = await client
    .from("events")
    .select(
      "id, event_name, description, event_category, venue_name, address, city, district, state, latitude, longitude, event_date, start_time, end_time, event_image_path, status, change_revision, last_change_summary, last_changed_at, cancelled_at, cancellation_reason, created_at, updated_at, job_roles(*)"
    )
    .eq("id", eventId)
    .eq("status", "published")
    .maybeSingle();

  if (error) {
    throw mapDatabaseError(error, "Failed to load event details.");
  }

  if (!data) {
    throw HttpErrors.notFound("Published event not found.");
  }

  const typed = data as Omit<EventRow, "recruiter_id"> & {
    job_roles: JobRoleRow[];
  };

  const vacancyMap = await fetchVacancyCountMap(
    (typed.job_roles ?? []).map((r) => r.id),
    accessToken
  );

  return {
    ...typed,
    job_roles: enrichRoles(typed.job_roles ?? [], vacancyMap),
  };
}

export async function listRecruiterEventsWithSummary(
  recruiterId: string,
  accessToken: string
) {
  const client = createUserSupabaseClient(accessToken);
  const todayIst = getTodayKolkataIsoDate();

  const { data: eventsData, error: eventsError } = await client
    .from("events")
    .select("*, job_roles(*)")
    .eq("recruiter_id", recruiterId)
    .order("created_at", { ascending: false });

  if (eventsError) {
    throw mapDatabaseError(eventsError, "Failed to load your events.");
  }

  const events = (eventsData ?? []) as Array<
    EventRow & { job_roles: JobRoleRow[] }
  >;

  const allRoleIds = events.flatMap((e) => (e.job_roles ?? []).map((r) => r.id));
  const allEventIds = events.map((e) => e.id);

  let totalApplicationsCount = 0;
  let pendingApplicationsCount = 0;
  let approvedWorkersCount = 0;
  let confirmedWorkersCount = 0;
  let checkedInCount = 0;
  let pendingPaymentsCount = 0;
  const vacancyMap = new Map<string, number>();

  const applicationsByEvent = new Map<string, number>();
  const confirmedByEvent = new Map<string, number>();
  const checkedInByEvent = new Map<string, number>();
  const pendingPayByEvent = new Map<string, number>();

  if (allRoleIds.length > 0) {
    const [appsRes, asnRes, attRes, payRes] = await Promise.all([
      client
        .from("applications")
        .select("job_role_id, status")
        .in("job_role_id", allRoleIds),
      client
        .from("assignments")
        .select("event_id, job_role_id, status, hold_expires_at")
        .eq("recruiter_id", recruiterId),
      client
        .from("attendance_records")
        .select("event_id, status")
        .in("event_id", allEventIds),
      client
        .from("payment_records")
        .select("event_id, status")
        .eq("recruiter_id", recruiterId),
    ]);

    if (appsRes.error) {
      throw mapDatabaseError(appsRes.error, "Failed to load application stats.");
    }

    const roleToEvent = new Map<string, string>();
    for (const ev of events) {
      for (const role of ev.job_roles ?? []) {
        roleToEvent.set(role.id, ev.id);
      }
    }

    for (const app of appsRes.data ?? []) {
      totalApplicationsCount += 1;
      const evId = roleToEvent.get(app.job_role_id);
      if (evId) {
        applicationsByEvent.set(evId, (applicationsByEvent.get(evId) ?? 0) + 1);
      }
      if (app.status === "pending") pendingApplicationsCount += 1;
      if (app.status === "approved") approvedWorkersCount += 1;
    }

    const nowIso = new Date().toISOString();
    for (const asn of asnRes.data ?? []) {
      const isOccupied =
        asn.status === "confirmed" ||
        (asn.status === "awaiting_confirmation" && asn.hold_expires_at > nowIso);

      if (isOccupied) {
        vacancyMap.set(
          asn.job_role_id,
          (vacancyMap.get(asn.job_role_id) ?? 0) + 1
        );
      }
      if (asn.status === "confirmed" || asn.status === "completed") {
        confirmedWorkersCount += 1;
        confirmedByEvent.set(
          asn.event_id,
          (confirmedByEvent.get(asn.event_id) ?? 0) + 1
        );
      }
    }

    for (const att of attRes.data ?? []) {
      if (
        att.status === "checked_in" ||
        att.status === "present" ||
        att.status === "completed"
      ) {
        checkedInCount += 1;
        checkedInByEvent.set(
          att.event_id,
          (checkedInByEvent.get(att.event_id) ?? 0) + 1
        );
      }
    }

    for (const pay of payRes.data ?? []) {
      if (pay.status === "pending" || pay.status === "processing") {
        pendingPaymentsCount += 1;
        pendingPayByEvent.set(
          pay.event_id,
          (pendingPayByEvent.get(pay.event_id) ?? 0) + 1
        );
      }
    }
  }

  const enrichedEvents = events.map((ev) => ({
    ...ev,
    job_roles: enrichRoles(ev.job_roles ?? [], vacancyMap),
    metrics: {
      applicationsCount: applicationsByEvent.get(ev.id) ?? 0,
      confirmedCount: confirmedByEvent.get(ev.id) ?? 0,
      checkedInCount: checkedInByEvent.get(ev.id) ?? 0,
      pendingPaymentsCount: pendingPayByEvent.get(ev.id) ?? 0,
    },
  }));

  const summary = {
    totalEventsCount: enrichedEvents.length,
    publishedEventsCount: enrichedEvents.filter((e) => e.status === "published")
      .length,
    draftEventsCount: enrichedEvents.filter((e) => e.status === "draft").length,
    upcomingEventsCount: enrichedEvents.filter(
      (e) => e.status === "published" && e.event_date >= todayIst
    ).length,
    totalJobRolesCount: allRoleIds.length,
    totalApplicationsCount,
    pendingApplicationsCount,
    approvedWorkersCount,
    confirmedWorkersCount,
    checkedInCount,
    pendingPaymentsCount,
  };

  return {
    summary,
    items: enrichedEvents,
  };
}

export async function getRecruiterEventById(
  recruiterId: string,
  accessToken: string,
  eventId: string
) {
  const client = createUserSupabaseClient(accessToken);
  const { data, error } = await client
    .from("events")
    .select("*, job_roles(*)")
    .eq("id", eventId)
    .eq("recruiter_id", recruiterId)
    .maybeSingle();

  if (error) {
    throw mapDatabaseError(error, "Failed to load event.");
  }
  if (!data) {
    throw HttpErrors.notFound("Event not found or access denied.");
  }

  const typed = data as EventRow & { job_roles: JobRoleRow[] };
  const vacancyMap = await fetchVacancyCountMap(
    (typed.job_roles ?? []).map((r) => r.id),
    accessToken
  );

  return {
    ...typed,
    job_roles: enrichRoles(typed.job_roles ?? [], vacancyMap),
  };
}

export async function createRecruiterEvent(
  recruiterId: string,
  accessToken: string,
  input: CreateEventInput
) {
  const client = createUserSupabaseClient(accessToken);

  if (input.eventDate < getTodayKolkataIsoDate()) {
    throw HttpErrors.badRequest("Event date cannot be in the past.");
  }

  const { data: createdEvent, error: insertError } = await client
    .from("events")
    .insert({
      recruiter_id: recruiterId,
      event_name: input.eventName,
      description: input.description ?? null,
      event_category: input.eventCategory ?? null,
      venue_name: input.venueName ?? null,
      address: input.address,
      city: input.city,
      district: input.district ?? null,
      state: input.state ?? "Tamil Nadu",
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      event_date: input.eventDate,
      start_time: input.startTime,
      end_time: input.endTime,
      event_image_path: input.eventImagePath ?? null,
      status: "draft",
    })
    .select("*")
    .single();

  if (insertError || !createdEvent) {
    throw mapDatabaseError(insertError, "Failed to create event.");
  }

  let createdRoles: JobRoleRow[] = [];
  if (input.roles.length > 0) {
    const rolePayload = input.roles.map((r) => ({
      event_id: createdEvent.id,
      role_title: r.roleTitle,
      role_description: r.roleDescription ?? null,
      required_workers: r.requiredWorkers,
      pay_amount: r.payAmount,
      skills_required: r.skillsRequired ?? [],
    }));

    const { data: rolesData, error: rolesError } = await client
      .from("job_roles")
      .insert(rolePayload)
      .select("*");

    if (rolesError) {
      throw mapDatabaseError(
        rolesError,
        "Event saved as draft, but saving job roles failed."
      );
    }
    createdRoles = (rolesData ?? []) as JobRoleRow[];
  }

  if (input.publishImmediately) {
    if (createdRoles.length === 0) {
      throw HttpErrors.badRequest(
        "Event must contain at least one job role before publishing."
      );
    }

    const { data: published, error: pubError } = await client
      .from("events")
      .update({ status: "published" })
      .eq("id", createdEvent.id)
      .eq("recruiter_id", recruiterId)
      .select("*")
      .single();

    if (pubError || !published) {
      throw mapDatabaseError(pubError, "Failed to publish event.");
    }

    return {
      ...published,
      job_roles: enrichRoles(createdRoles, new Map()),
    };
  }

  return {
    ...createdEvent,
    job_roles: enrichRoles(createdRoles, new Map()),
  };
}

export async function updateRecruiterEvent(
  recruiterId: string,
  accessToken: string,
  eventId: string,
  input: UpdateEventInput
) {
  const client = createUserSupabaseClient(accessToken);

  const existing = await getRecruiterEventById(recruiterId, accessToken, eventId);
  if (existing.status === "cancelled" || existing.status === "completed") {
    throw HttpErrors.conflict(
      `Cannot edit an event that is already ${existing.status}.`
    );
  }

  const nextStart = input.startTime ?? existing.start_time;
  const nextEnd = input.endTime ?? existing.end_time;
  if (!isTimeAfter(nextStart, nextEnd)) {
    throw HttpErrors.badRequest("End time must be after start time.");
  }

  const nextDate = input.eventDate ?? existing.event_date;
  if (nextDate < getTodayKolkataIsoDate()) {
    throw HttpErrors.badRequest("Event date cannot be in the past.");
  }

  const scheduleChanged =
    (input.eventDate !== undefined && input.eventDate !== existing.event_date) ||
    (input.startTime !== undefined &&
      input.startTime.slice(0, 5) !== existing.start_time.slice(0, 5)) ||
    (input.endTime !== undefined &&
      input.endTime.slice(0, 5) !== existing.end_time.slice(0, 5));

  const venueChanged =
    (input.venueName !== undefined && input.venueName !== existing.venue_name) ||
    (input.address !== undefined && input.address !== existing.address) ||
    (input.city !== undefined && input.city !== existing.city);

  const majorChange = scheduleChanged || venueChanged;
  const changeSummaryParts: string[] = [];
  if (scheduleChanged) changeSummaryParts.push("schedule updated");
  if (venueChanged) changeSummaryParts.push("venue/address updated");
  const changeSummary =
    changeSummaryParts.length > 0
      ? `Event ${changeSummaryParts.join(" & ")}`
      : "Event details updated";

  const nextRevision = majorChange
    ? existing.change_revision + 1
    : existing.change_revision;

  const { data: updated, error } = await client
    .from("events")
    .update({
      ...(input.eventName !== undefined ? { event_name: input.eventName } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.eventCategory !== undefined
        ? { event_category: input.eventCategory }
        : {}),
      ...(input.venueName !== undefined ? { venue_name: input.venueName } : {}),
      ...(input.address !== undefined ? { address: input.address } : {}),
      ...(input.city !== undefined ? { city: input.city } : {}),
      ...(input.district !== undefined ? { district: input.district } : {}),
      ...(input.state !== undefined ? { state: input.state } : {}),
      ...(input.latitude !== undefined ? { latitude: input.latitude } : {}),
      ...(input.longitude !== undefined ? { longitude: input.longitude } : {}),
      ...(input.eventDate !== undefined ? { event_date: input.eventDate } : {}),
      ...(input.startTime !== undefined ? { start_time: input.startTime } : {}),
      ...(input.endTime !== undefined ? { end_time: input.endTime } : {}),
      ...(input.eventImagePath !== undefined
        ? { event_image_path: input.eventImagePath }
        : {}),
      ...(majorChange
        ? {
            change_revision: nextRevision,
            last_change_summary: changeSummary,
            last_changed_at: new Date().toISOString(),
          }
        : {}),
    })
    .eq("id", eventId)
    .eq("recruiter_id", recruiterId)
    .select("*")
    .single();

  if (error || !updated) {
    throw mapDatabaseError(error, "Failed to update event.");
  }

  if (majorChange) {
    await client.from("event_change_logs").insert({
      event_id: eventId,
      recruiter_id: recruiterId,
      change_type: scheduleChanged ? "schedule_changed" : "venue_changed",
      summary: changeSummary,
      previous_values: {
        event_date: existing.event_date,
        start_time: existing.start_time,
        end_time: existing.end_time,
        venue_name: existing.venue_name,
        address: existing.address,
        city: existing.city,
      },
      new_values: {
        event_date: updated.event_date,
        start_time: updated.start_time,
        end_time: updated.end_time,
        venue_name: updated.venue_name,
        address: updated.address,
        city: updated.city,
      },
    });
  }

  return getRecruiterEventById(recruiterId, accessToken, eventId);
}

export async function publishRecruiterEvent(
  recruiterId: string,
  accessToken: string,
  eventId: string
) {
  const client = createUserSupabaseClient(accessToken);
  const existing = await getRecruiterEventById(recruiterId, accessToken, eventId);

  if (existing.status === "cancelled" || existing.status === "completed") {
    throw HttpErrors.conflict(
      `Cannot publish an event with status '${existing.status}'.`
    );
  }

  if (existing.status === "published") {
    return existing;
  }

  if (existing.event_date < getTodayKolkataIsoDate()) {
    throw HttpErrors.badRequest(
      "Update the event date to today or future before publishing."
    );
  }

  if (!existing.job_roles || existing.job_roles.length === 0) {
    throw HttpErrors.badRequest(
      "Add at least one valid job role before publishing this event."
    );
  }

  const { error } = await client
    .from("events")
    .update({ status: "published" })
    .eq("id", eventId)
    .eq("recruiter_id", recruiterId);

  if (error) {
    throw mapDatabaseError(error, "Failed to publish event.");
  }

  return getRecruiterEventById(recruiterId, accessToken, eventId);
}

export async function cancelRecruiterEvent(
  recruiterId: string,
  accessToken: string,
  eventId: string,
  reason?: string | null
) {
  const client = createUserSupabaseClient(accessToken);
  const { error } = await client.rpc("cancel_event_safely", {
    p_event_id: eventId,
    p_reason: reason ?? null,
  });

  if (error) {
    throw mapDatabaseError(error, "Failed to cancel event.");
  }

  return getRecruiterEventById(recruiterId, accessToken, eventId);
}

export async function completeRecruiterEvent(
  recruiterId: string,
  accessToken: string,
  eventId: string
) {
  const client = createUserSupabaseClient(accessToken);
  const { error } = await client.rpc("complete_event_and_mark_assignments", {
    p_event_id: eventId,
  });

  if (error) {
    throw mapDatabaseError(error, "Failed to complete event.");
  }

  return getRecruiterEventById(recruiterId, accessToken, eventId);
}
