import { apiRequest } from "../lib/api";
import type {
  CreateEventPayload,
  CreateJobRolePayload,
  DiscoveryFilterParams,
  DiscoveryResponse,
  JobRoleItem,
  MarketplaceEvent,
  NotificationItem,
  PaymentStatus,
  PublishedJobRoleDetail,
  RecruiterAttendanceResponse,
  RecruiterEventsResponse,
  RecruiterPaymentItem,
  RecruiterRoleApplicationGroup,
  UpdateEventPayload,
  WorkerApplicationItem,
  WorkerAssignmentItem,
  WorkerEarningsResponse,
  WorkerFullProfile,
} from "../types/marketplace.types";

function buildQueryString(params: Record<string, string | number | undefined>) {
  const entries = Object.entries(params).filter(
    ([, val]) => val !== undefined && String(val).trim() !== ""
  );
  if (entries.length === 0) return "";
  const query = entries
    .map(
      ([key, val]) =>
        `${encodeURIComponent(key)}=${encodeURIComponent(String(val).trim())}`
    )
    .join("&");
  return `?${query}`;
}

// -----------------------------------------------------------------------------
// Worker & Public Discovery API
// -----------------------------------------------------------------------------
export function fetchPublishedEvents(filters: DiscoveryFilterParams) {
  const qs = buildQueryString({
    search: filters.search,
    city: filters.city,
    district: filters.district,
    eventDate: filters.eventDate,
    startDate: filters.startDate,
    endDate: filters.endDate,
    lat: filters.lat,
    lng: filters.lng,
    radiusKm: filters.radiusKm,
    roleTitle: filters.roleTitle,
    eventCategory: filters.eventCategory,
    minPay: filters.minPay,
    maxPay: filters.maxPay,
    preferredTime: filters.preferredTime,
    timeStart: filters.timeStart,
    timeEnd: filters.timeEnd,
    sortBy: filters.sortBy,
    page: filters.page ?? 1,
    limit: filters.limit ?? 10,
  });
  return apiRequest<DiscoveryResponse>(`/api/events${qs}`);
}

export function fetchPublishedJobRoleDetail(roleId: string) {
  return apiRequest<PublishedJobRoleDetail>(`/api/jobs/${roleId}`);
}

export function submitJobApplication(
  roleId: string,
  applicationMessage?: string
) {
  return apiRequest<{ id: string; status: string }>(
    `/api/worker/roles/${roleId}/applications`,
    {
      method: "POST",
      requireAuth: true,
      body: { applicationMessage: applicationMessage?.trim() || null },
    }
  );
}

export function fetchWorkerApplications() {
  return apiRequest<WorkerApplicationItem[]>("/api/worker/applications", {
    requireAuth: true,
  });
}

export function withdrawWorkerApplication(applicationId: string) {
  return apiRequest<{ id: string; status: string }>(
    `/api/worker/applications/${applicationId}/withdraw`,
    {
      method: "POST",
      requireAuth: true,
    }
  );
}

// -----------------------------------------------------------------------------
// Worker Bookings / Assignments & Check-In
// -----------------------------------------------------------------------------
export function fetchWorkerAssignments() {
  return apiRequest<WorkerAssignmentItem[]>("/api/worker/assignments", {
    requireAuth: true,
  });
}

export function acceptAssignmentOffer(assignmentId: string) {
  return apiRequest<{ id: string; status: string }>(
    `/api/worker/assignments/${assignmentId}/accept`,
    { method: "POST", requireAuth: true }
  );
}

export function declineAssignmentOffer(assignmentId: string) {
  return apiRequest<{ id: string; status: string }>(
    `/api/worker/assignments/${assignmentId}/decline`,
    { method: "POST", requireAuth: true }
  );
}

export function acknowledgeEventChange(assignmentId: string) {
  return apiRequest<{ id: string }>(
    `/api/worker/assignments/${assignmentId}/acknowledge-change`,
    { method: "POST", requireAuth: true }
  );
}

export function workerCheckInWithToken(
  eventId: string,
  payload: { qrToken?: string; shortCode?: string }
) {
  return apiRequest<{ id: string; status: string }>(
    `/api/worker/events/${eventId}/checkin`,
    { method: "POST", requireAuth: true, body: payload }
  );
}

export function workerCheckOutShift(assignmentId: string) {
  return apiRequest<{ id: string; status: string }>(
    `/api/worker/assignments/${assignmentId}/checkout`,
    { method: "POST", requireAuth: true }
  );
}

// -----------------------------------------------------------------------------
// Notifications & Push Tokens
// -----------------------------------------------------------------------------
export function fetchNotifications() {
  return apiRequest<{ items: NotificationItem[]; unreadCount: number }>(
    "/api/notifications",
    { requireAuth: true }
  );
}

export function markNotificationRead(notificationId: string) {
  return apiRequest<NotificationItem>(
    `/api/notifications/${notificationId}/read`,
    { method: "POST", requireAuth: true }
  );
}

export function markAllNotificationsRead() {
  return apiRequest<{ updated: boolean }>("/api/notifications/read-all", {
    method: "POST",
    requireAuth: true,
  });
}

export function registerExpoPushToken(
  expoPushToken: string,
  platform: "ios" | "android" | "web"
) {
  return apiRequest<{ registered: boolean }>("/api/notifications/push-token", {
    method: "POST",
    requireAuth: true,
    body: { expoPushToken, platform },
  });
}

// -----------------------------------------------------------------------------
// Earnings, Payments & Reviews
// -----------------------------------------------------------------------------
export function fetchWorkerEarnings() {
  return apiRequest<WorkerEarningsResponse>("/api/worker/earnings", {
    requireAuth: true,
  });
}

export function fetchRecruiterEventPayments(eventId: string) {
  return apiRequest<RecruiterPaymentItem[]>(
    `/api/recruiter/events/${eventId}/payments`,
    { requireAuth: true }
  );
}

export function updatePaymentStatus(
  paymentId: string,
  status: PaymentStatus,
  note?: string
) {
  return apiRequest<{ id: string; status: PaymentStatus }>(
    `/api/recruiter/payments/${paymentId}/status`,
    { method: "POST", requireAuth: true, body: { status, note } }
  );
}

export function submitAssignmentReview(payload: {
  assignmentId: string;
  rating: number;
  comment?: string;
}) {
  return apiRequest<{ id: string; rating: number }>("/api/reviews", {
    method: "POST",
    requireAuth: true,
    body: payload,
  });
}

export function fetchMyReviews() {
  return apiRequest<{
    averageRating: number | null;
    receivedCount: number;
    written: Array<{ id: string; assignment_id: string; rating: number; comment: string | null }>;
    received: Array<{ id: string; rating: number; comment: string | null; created_at: string }>;
  }>("/api/reviews/my", { requireAuth: true });
}

// -----------------------------------------------------------------------------
// Worker Profile
// -----------------------------------------------------------------------------
export function fetchWorkerProfile() {
  return apiRequest<{ profile: WorkerFullProfile; completionPercent: number }>(
    "/api/worker/profile",
    { requireAuth: true }
  );
}

export function updateWorkerProfile(payload: Partial<{
  fullName: string;
  location: string;
  avatarPath: string | null;
  skills: string[];
  experienceYears: number;
  experienceSummary: string | null;
  languagesKnown: string[];
  preferredRoles: string[];
  preferredLocations: string[];
  preferredShiftTimes: Array<"morning" | "afternoon" | "evening" | "night">;
  bio: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
}>) {
  return apiRequest<{ profile: WorkerFullProfile; completionPercent: number }>(
    "/api/worker/profile",
    { method: "PATCH", requireAuth: true, body: payload }
  );
}

// -----------------------------------------------------------------------------
// Recruiter Events, Attendance QR & Applications
// -----------------------------------------------------------------------------
export function fetchRecruiterEvents() {
  return apiRequest<RecruiterEventsResponse>("/api/recruiter/events", {
    requireAuth: true,
  });
}

export function fetchRecruiterEventDetail(eventId: string) {
  return apiRequest<MarketplaceEvent>(`/api/recruiter/events/${eventId}`, {
    requireAuth: true,
  });
}

export function createRecruiterEvent(payload: CreateEventPayload) {
  return apiRequest<MarketplaceEvent>("/api/recruiter/events", {
    method: "POST",
    requireAuth: true,
    body: payload,
  });
}

export function updateRecruiterEvent(
  eventId: string,
  payload: UpdateEventPayload
) {
  return apiRequest<MarketplaceEvent>(`/api/recruiter/events/${eventId}`, {
    method: "PATCH",
    requireAuth: true,
    body: payload,
  });
}

export function publishRecruiterEvent(eventId: string) {
  return apiRequest<MarketplaceEvent>(
    `/api/recruiter/events/${eventId}/publish`,
    { method: "POST", requireAuth: true }
  );
}

export function cancelRecruiterEvent(eventId: string, reason?: string) {
  return apiRequest<MarketplaceEvent>(
    `/api/recruiter/events/${eventId}/cancel`,
    { method: "POST", requireAuth: true, body: { reason } }
  );
}

export function completeRecruiterEvent(eventId: string) {
  return apiRequest<MarketplaceEvent>(
    `/api/recruiter/events/${eventId}/complete`,
    { method: "POST", requireAuth: true }
  );
}

export function addJobRoleToEvent(
  eventId: string,
  payload: CreateJobRolePayload
) {
  return apiRequest<JobRoleItem>(`/api/recruiter/events/${eventId}/roles`, {
    method: "POST",
    requireAuth: true,
    body: payload,
  });
}

export function updateJobRole(
  roleId: string,
  payload: Partial<CreateJobRolePayload>
) {
  return apiRequest<JobRoleItem>(`/api/recruiter/roles/${roleId}`, {
    method: "PATCH",
    requireAuth: true,
    body: payload,
  });
}

export function deleteJobRole(roleId: string) {
  return apiRequest<{ deletedId: string }>(`/api/recruiter/roles/${roleId}`, {
    method: "DELETE",
    requireAuth: true,
  });
}

export function fetchRecruiterApplications(filters?: {
  eventId?: string;
  status?: string;
}) {
  const qs = buildQueryString({
    eventId: filters?.eventId,
    status: filters?.status,
  });
  return apiRequest<RecruiterRoleApplicationGroup[]>(
    `/api/recruiter/applications${qs}`,
    { requireAuth: true }
  );
}

export function approveApplication(applicationId: string) {
  return apiRequest<{ id: string; status: string }>(
    `/api/recruiter/applications/${applicationId}/approve`,
    { method: "POST", requireAuth: true }
  );
}

export function rejectApplication(applicationId: string) {
  return apiRequest<{ id: string; status: string }>(
    `/api/recruiter/applications/${applicationId}/reject`,
    { method: "POST", requireAuth: true }
  );
}

export function generateEventCheckinToken(eventId: string) {
  return apiRequest<{
    eventId: string;
    qrPayload: string;
    rawToken: string;
    shortCode: string;
    expiresAt: string;
  }>(`/api/recruiter/events/${eventId}/checkin-token`, {
    method: "POST",
    requireAuth: true,
  });
}

export function fetchRecruiterEventAttendance(eventId: string) {
  return apiRequest<RecruiterAttendanceResponse>(
    `/api/recruiter/events/${eventId}/attendance`,
    { requireAuth: true }
  );
}

export function markRecruiterAttendance(
  assignmentId: string,
  status: "present" | "absent" | "checked_in" | "completed",
  reason?: string
) {
  return apiRequest<{ id: string; status: string }>(
    `/api/recruiter/assignments/${assignmentId}/attendance`,
    { method: "POST", requireAuth: true, body: { status, reason } }
  );
}
