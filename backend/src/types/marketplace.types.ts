export type UserRole = "worker" | "recruiter";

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
export type ReviewDirection = "worker_to_recruiter" | "recruiter_to_worker";

export interface AuthenticatedUserContext {
  userId: string;
  email: string;
  role: UserRole;
  fullName: string;
  location: string;
  accessToken: string;
}

export type EventRow = {
  id: string;
  recruiter_id: string;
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
  change_revision: number;
  last_change_summary: string | null;
  last_changed_at: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  created_at: string;
  updated_at: string;
};

export type JobRoleRow = {
  id: string;
  event_id: string;
  role_title: string;
  role_description: string | null;
  required_workers: number;
  pay_amount: number;
  skills_required: string[];
  created_at: string;
  updated_at: string;
};

export type ApplicationRow = {
  id: string;
  job_role_id: string;
  worker_id: string;
  application_message: string | null;
  status: ApplicationStatus;
  applied_at: string;
  reviewed_at: string | null;
  updated_at: string;
};

export type AssignmentRow = {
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
  worker_acknowledged_change_revision: number;
  requires_change_acknowledgement: boolean;
  created_at: string;
  updated_at: string;
};

export type AttendanceRecordRow = {
  id: string;
  assignment_id: string;
  event_id: string;
  job_role_id: string;
  worker_id: string;
  status: AttendanceStatus;
  check_in_method: "qr" | "manual" | "recruiter" | null;
  checked_in_at: string | null;
  checked_out_at: string | null;
  marked_by_recruiter_id: string | null;
  correction_reason: string | null;
  created_at: string;
  updated_at: string;
};

export type NotificationRow = {
  id: string;
  recipient_id: string;
  recipient_role: UserRole;
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
};

export type PaymentRecordRow = {
  id: string;
  assignment_id: string;
  event_id: string;
  worker_id: string;
  recruiter_id: string;
  agreed_amount: number;
  status: PaymentStatus;
  reference_note: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ReviewRow = {
  id: string;
  assignment_id: string;
  event_id: string;
  reviewer_id: string;
  reviewee_id: string;
  direction: ReviewDirection;
  rating: number;
  comment: string | null;
  is_flagged: boolean;
  moderation_status: "active" | "flagged" | "hidden";
  created_at: string;
  updated_at: string;
};

export type WorkerRow = {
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
  preferred_shift_times: string[];
  bio: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  created_at: string;
  updated_at: string;
};

export type RecruiterRow = {
  id: string;
  full_name: string;
  email: string;
  phone_number: string;
  age: number;
  location: string;
  created_at: string;
  updated_at: string;
};

export type Database = {
  public: {
    Tables: {
      workers: {
        Row: WorkerRow;
        Insert: Partial<WorkerRow> & {
          id: string;
          full_name: string;
          email: string;
          phone_number: string;
          age: number;
          location: string;
        };
        Update: Partial<
          Omit<WorkerRow, "id" | "email" | "created_at" | "updated_at">
        >;
        Relationships: [];
      };
      recruiters: {
        Row: RecruiterRow;
        Insert: Omit<RecruiterRow, "created_at" | "updated_at">;
        Update: Partial<
          Pick<RecruiterRow, "full_name" | "phone_number" | "age" | "location">
        >;
        Relationships: [];
      };
      events: {
        Row: EventRow;
        Insert: {
          id?: string;
          recruiter_id: string;
          event_name: string;
          description?: string | null;
          event_category?: string | null;
          venue_name?: string | null;
          address: string;
          city: string;
          district?: string | null;
          state?: string;
          latitude?: number | null;
          longitude?: number | null;
          event_date: string;
          start_time: string;
          end_time: string;
          event_image_path?: string | null;
          status?: EventStatus;
        };
        Update: Partial<{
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
          change_revision: number;
          last_change_summary: string | null;
          last_changed_at: string | null;
          cancelled_at: string | null;
          cancellation_reason: string | null;
        }>;
        Relationships: [
          {
            foreignKeyName: "events_recruiter_id_fkey";
            columns: ["recruiter_id"];
            isOneToOne: false;
            referencedRelation: "recruiters";
            referencedColumns: ["id"];
          }
        ];
      };
      job_roles: {
        Row: JobRoleRow;
        Insert: {
          id?: string;
          event_id: string;
          role_title: string;
          role_description?: string | null;
          required_workers: number;
          pay_amount: number;
          skills_required?: string[];
        };
        Update: Partial<{
          role_title: string;
          role_description: string | null;
          required_workers: number;
          pay_amount: number;
          skills_required: string[];
        }>;
        Relationships: [
          {
            foreignKeyName: "job_roles_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          }
        ];
      };
      applications: {
        Row: ApplicationRow;
        Insert: {
          id?: string;
          job_role_id: string;
          worker_id: string;
          application_message?: string | null;
          status?: ApplicationStatus;
        };
        Update: Partial<{
          status: ApplicationStatus;
        }>;
        Relationships: [
          {
            foreignKeyName: "applications_job_role_id_fkey";
            columns: ["job_role_id"];
            isOneToOne: false;
            referencedRelation: "job_roles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_worker_id_fkey";
            columns: ["worker_id"];
            isOneToOne: false;
            referencedRelation: "workers";
            referencedColumns: ["id"];
          }
        ];
      };
      assignments: {
        Row: AssignmentRow;
        Insert: Partial<AssignmentRow> & {
          application_id: string;
          job_role_id: string;
          event_id: string;
          worker_id: string;
          recruiter_id: string;
          agreed_pay: number;
          hold_expires_at: string;
        };
        Update: Partial<AssignmentRow>;
        Relationships: [
          {
            foreignKeyName: "assignments_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "assignments_job_role_id_fkey";
            columns: ["job_role_id"];
            isOneToOne: false;
            referencedRelation: "job_roles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "assignments_worker_id_fkey";
            columns: ["worker_id"];
            isOneToOne: false;
            referencedRelation: "workers";
            referencedColumns: ["id"];
          }
        ];
      };
      event_checkin_tokens: {
        Row: {
          id: string;
          event_id: string;
          recruiter_id: string;
          token_hash: string;
          short_code: string;
          expires_at: string;
          is_revoked: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          recruiter_id: string;
          token_hash: string;
          short_code: string;
          expires_at: string;
          is_revoked?: boolean;
        };
        Update: Partial<{ is_revoked: boolean }>;
        Relationships: [];
      };
      attendance_records: {
        Row: AttendanceRecordRow;
        Insert: Partial<AttendanceRecordRow> & {
          assignment_id: string;
          event_id: string;
          job_role_id: string;
          worker_id: string;
        };
        Update: Partial<AttendanceRecordRow>;
        Relationships: [
          {
            foreignKeyName: "attendance_records_assignment_id_fkey";
            columns: ["assignment_id"];
            isOneToOne: true;
            referencedRelation: "assignments";
            referencedColumns: ["id"];
          }
        ];
      };
      notifications: {
        Row: NotificationRow;
        Insert: Omit<NotificationRow, "id" | "created_at">;
        Update: Partial<Pick<NotificationRow, "is_read" | "read_at">>;
        Relationships: [];
      };
      device_push_tokens: {
        Row: {
          id: string;
          user_id: string;
          expo_push_token: string;
          platform: "ios" | "android" | "web";
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          expo_push_token: string;
          platform: "ios" | "android" | "web";
        };
        Update: Partial<{ expo_push_token: string; platform: "ios" | "android" | "web" }>;
        Relationships: [];
      };
      payment_records: {
        Row: PaymentRecordRow;
        Insert: Partial<PaymentRecordRow> & {
          assignment_id: string;
          event_id: string;
          worker_id: string;
          recruiter_id: string;
          agreed_amount: number;
        };
        Update: Partial<Pick<PaymentRecordRow, "status" | "reference_note" | "paid_at">>;
        Relationships: [
          {
            foreignKeyName: "payment_records_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payment_records_assignment_id_fkey";
            columns: ["assignment_id"];
            isOneToOne: true;
            referencedRelation: "assignments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payment_records_worker_id_fkey";
            columns: ["worker_id"];
            isOneToOne: false;
            referencedRelation: "workers";
            referencedColumns: ["id"];
          }
        ];
      };
      payment_audit_logs: {
        Row: {
          id: string;
          payment_record_id: string;
          changed_by: string;
          previous_status: string | null;
          new_status: string;
          note: string | null;
          created_at: string;
        };
        Insert: {
          payment_record_id: string;
          changed_by: string;
          previous_status?: string | null;
          new_status: string;
          note?: string | null;
        };
        Update: never;
        Relationships: [];
      };
      reviews: {
        Row: ReviewRow;
        Insert: Partial<ReviewRow> & {
          assignment_id: string;
          event_id: string;
          reviewer_id: string;
          reviewee_id: string;
          direction: ReviewDirection;
          rating: number;
        };
        Update: Partial<Pick<ReviewRow, "is_flagged">>;
        Relationships: [];
      };
      event_change_logs: {
        Row: {
          id: string;
          event_id: string;
          recruiter_id: string;
          change_type: string;
          summary: string;
          previous_values: Record<string, unknown>;
          new_values: Record<string, unknown>;
          created_at: string;
        };
        Insert: {
          event_id: string;
          recruiter_id: string;
          change_type: string;
          summary: string;
          previous_values?: Record<string, unknown>;
          new_values?: Record<string, unknown>;
        };
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      approve_job_application: {
        Args: { p_application_id: string };
        Returns: ApplicationRow;
      };
      reject_job_application: {
        Args: { p_application_id: string };
        Returns: ApplicationRow;
      };
      accept_assignment_offer: {
        Args: { p_assignment_id: string };
        Returns: AssignmentRow;
      };
      decline_assignment_offer: {
        Args: { p_assignment_id: string };
        Returns: AssignmentRow;
      };
      worker_qr_checkin: {
        Args: { p_event_id: string; p_token_hash: string; p_method?: string };
        Returns: AttendanceRecordRow;
      };
      worker_checkout: {
        Args: { p_assignment_id: string };
        Returns: AttendanceRecordRow;
      };
      recruiter_mark_attendance: {
        Args: { p_assignment_id: string; p_status: string; p_reason?: string | null };
        Returns: AttendanceRecordRow;
      };
      complete_event_and_mark_assignments: {
        Args: { p_event_id: string };
        Returns: EventRow;
      };
      cancel_event_safely: {
        Args: { p_event_id: string; p_reason?: string | null };
        Returns: EventRow;
      };
      acknowledge_event_change: {
        Args: { p_assignment_id: string };
        Returns: AssignmentRow;
      };
      update_payment_status: {
        Args: { p_payment_id: string; p_new_status: string; p_note?: string | null };
        Returns: PaymentRecordRow;
      };
      submit_assignment_review: {
        Args: { p_assignment_id: string; p_rating: number; p_comment?: string | null };
        Returns: ReviewRow;
      };
      get_job_role_vacancy_counts: {
        Args: { p_role_ids: string[] };
        Returns: Array<{ job_role_id: string; approved_count: number }>;
      };
      get_recruiter_applications: {
        Args: { p_event_id?: string | null; p_status?: string | null };
        Returns: Array<{
          application_id: string;
          job_role_id: string;
          role_title: string;
          required_workers: number;
          pay_amount: number;
          event_id: string;
          event_name: string;
          event_date: string;
          worker_id: string;
          worker_name: string;
          worker_location: string;
          worker_age: number;
          application_message: string | null;
          status: ApplicationStatus;
          applied_at: string;
          reviewed_at: string | null;
        }>;
      };
    };
  };
};
