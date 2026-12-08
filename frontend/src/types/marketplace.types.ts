export type EventStatus = "draft" | "published" | "cancelled" | "completed";
export type ApplicationStatus = "pending" | "approved" | "rejected" | "withdrawn";
export type AssignmentStatus =
  | "awaiting_confirmation"
  | "confirmed"
  | "declined"
  | "cancelled"
  | "completed"
  | "no_show"
  | "expired";
export type AttendanceStatus =
  | "pending"
  | "checked_in"
  | "present"
  | "absent"
  | "completed";
export type PaymentStatus =
  | "not_due"
  | "pending"
  | "processing"
  | "paid"
  | "failed"
  | "refunded";
export type SortByOption =
  | "date_asc"
  | "date_desc"
  | "pay_desc"
  | "pay_asc"
  | "nearest"
  | "recent";
export type PreferredTimeOption =
  | "morning"
  | "afternoon"
  | "evening"
  | "night";

export interface JobRoleItem {
  id: string;
  event_id: string;
  role_title: string;
  role_description: string | null;
  required_workers: number;
  pay_amount: number;
  skills_required: string[];
  approved_count: number;
  remaining_vacancies: number;
  created_at: string;
  updated_at: string;
}

export interface MarketplaceEvent {
  id: string;
  event_name: string;
  description: string | null;
  event_category: string | null;
  venue_name: string | null;
  address: string;
  city: string;
  district: string | null;
  state: string;
  latitude: number | null;
  longitude: number | null;
  event_date: string;
  start_time: string;
  end_time: string;
  event_image_path: string | null;
  status: EventStatus;
  change_revision?: number;
  last_change_summary?: string | null;
  created_at: string;
  updated_at: string;
  distance_km?: number | null;
  job_roles: JobRoleItem[];
  metrics?: {
    applicationsCount: number;
    confirmedCount: number;
    checkedInCount: number;
    pendingPaymentsCount: number;
  };
}

export interface DiscoveryResponse {
  items: MarketplaceEvent[];
  availableRoles: string[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface RecruiterDashboardSummary {
  totalEventsCount: number;
  publishedEventsCount: number;
  draftEventsCount: number;
  upcomingEventsCount: number;
  totalJobRolesCount: number;
  totalApplicationsCount: number;
  pendingApplicationsCount: number;
  approvedWorkersCount: number;
  confirmedWorkersCount: number;
  checkedInCount: number;
  pendingPaymentsCount: number;
}

export interface RecruiterEventsResponse {
  summary: RecruiterDashboardSummary;
  items: MarketplaceEvent[];
}

export interface PublishedJobRoleDetail {
  id: string;
  event_id: string;
  role_title: string;
  role_description: string | null;
  required_workers: number;
  pay_amount: number;
  skills_required: string[];
  approved_count: number;
  remaining_vacancies: number;
  created_at: string;
  updated_at: string;
  event: Omit<MarketplaceEvent, "job_roles">;
}

export interface WorkerApplicationItem {
  id: string;
  job_role_id: string;
  status: ApplicationStatus;
  application_message: string | null;
  applied_at: string;
  reviewed_at: string | null;
  role_title: string;
  pay_amount: number;
  event_id: string;
  event_name: string;
  event_date: string;
  start_time: string;
  end_time: string;
  venue_name: string | null;
  city: string;
  event_status: EventStatus;
}

export interface RecruiterApplicantItem {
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
  applicants: RecruiterApplicantItem[];
}

export interface WorkerAssignmentItem {
  id: string;
  application_id: string;
  job_role_id: string;
  event_id: string;
  worker_id: string;
  recruiter_id: string;
  agreed_pay: number;
  status: AssignmentStatus;
  hold_expires_at: string;
  confirmed_at: string | null;
  declined_at: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  requires_change_acknowledgement: boolean;
  role_title: string;
  event: {
    id: string;
    event_name: string;
    event_date: string;
    start_time: string;
    end_time: string;
    venue_name: string | null;
    address: string;
    city: string;
    district: string | null;
    latitude: number | null;
    longitude: number | null;
    status: EventStatus;
    change_revision: number;
    last_change_summary: string | null;
  };
  attendance: {
    id: string;
    status: AttendanceStatus;
    check_in_method: string | null;
    checked_in_at: string | null;
    checked_out_at: string | null;
  } | null;
  payment: {
    id: string;
    agreed_amount: number;
    status: PaymentStatus;
    reference_note: string | null;
    paid_at: string | null;
  } | null;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  recipient_id: string;
  recipient_role: "worker" | "recruiter";
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

export interface WorkerEarningsResponse {
  summary: {
    totalCompletedEarnings: number;
    pendingAmount: number;
    paidAmount: number;
  };
  records: Array<{
    id: string;
    assignment_id: string;
    event_id: string;
    event_name: string;
    event_date: string;
    city: string;
    role_title: string;
    assignment_status: AssignmentStatus;
    agreed_amount: number;
    status: PaymentStatus;
    reference_note: string | null;
    paid_at: string | null;
    created_at: string;
  }>;
}

export interface RecruiterPaymentItem {
  id: string;
  assignment_id: string;
  worker_id: string;
  worker_name: string;
  worker_location: string;
  role_title: string;
  assignment_status: AssignmentStatus;
  agreed_amount: number;
  status: PaymentStatus;
  reference_note: string | null;
  paid_at: string | null;
}

export interface RecruiterAttendanceResponse {
  summary: {
    totalWorkers: number;
    pending: number;
    checkedIn: number;
    completed: number;
    absent: number;
  };
  items: Array<{
    assignment_id: string;
    worker_id: string;
    worker_name: string;
    worker_location: string;
    worker_age: number;
    role_title: string;
    assignment_status: AssignmentStatus;
    attendance_status: AttendanceStatus;
    check_in_method: string | null;
    checked_in_at: string | null;
    checked_out_at: string | null;
    correction_reason: string | null;
  }>;
}

export interface WorkerFullProfile {
  id: string;
  full_name: string;
  email: string;
  phone_number: string;
  age: number;
  location: string;
  avatar_path: string | null;
  skills: string[];
  experience_years: number;
  experience_summary: string | null;
  languages_known: string[];
  preferred_roles: string[];
  preferred_locations: string[];
  preferred_shift_times: PreferredTimeOption[];
  bio: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
}

export interface CreateJobRolePayload {
  roleTitle: string;
  roleDescription?: string | null;
  requiredWorkers: number;
  payAmount: number;
  skillsRequired?: string[];
}

export interface CreateEventPayload {
  eventName: string;
  description?: string | null;
  eventCategory?: string | null;
  venueName?: string | null;
  address: string;
  city: string;
  district?: string | null;
  state?: string;
  latitude?: number | null;
  longitude?: number | null;
  eventDate: string;
  startTime: string;
  endTime: string;
  eventImagePath?: string | null;
  publishImmediately?: boolean;
  roles?: CreateJobRolePayload[];
}

export type UpdateEventPayload = Partial<
  Omit<CreateEventPayload, "publishImmediately" | "roles">
>;

export interface DiscoveryFilterParams {
  search?: string;
  city?: string;
  district?: string;
  eventDate?: string;
  startDate?: string;
  endDate?: string;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  roleTitle?: string;
  eventCategory?: string;
  minPay?: number;
  maxPay?: number;
  preferredTime?: PreferredTimeOption;
  timeStart?: string;
  timeEnd?: string;
  sortBy?: SortByOption;
  page?: number;
  limit?: number;
}
