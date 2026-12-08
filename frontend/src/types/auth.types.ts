export type UserRole = "worker" | "recruiter";

export type RoleAccountRow = {
  id: string;
  full_name: string;
  email: string;
  phone_number: string;
  age: number;
  location: string;
  created_at: string;
  updated_at: string;
};

export interface UserProfile extends RoleAccountRow {
  role: UserRole;
}

export interface CreateProfilePayload {
  id: string;
  full_name: string;
  email: string;
  phone_number: string;
  age: number;
  role: UserRole;
  location: string;
}

export interface RegisterPayload {
  role: UserRole;
  fullName: string;
  email: string;
  password: string;
  phoneNumber: string;
  age: number;
  location: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

type RoleAccountTableDefinition = {
  Row: RoleAccountRow;
  Insert: {
    id: string;
    full_name: string;
    email: string;
    phone_number: string;
    age: number;
    location: string;
    created_at?: string;
    updated_at?: string;
  };
  Update: {
    full_name?: string;
    phone_number?: string;
    age?: number;
    location?: string;
    updated_at?: string;
  };
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      workers: RoleAccountTableDefinition;
      recruiters: RoleAccountTableDefinition;
    };
    Views: Record<string, never>;
    Functions: {
      is_existing_worker: {
        Args: { user_id: string };
        Returns: boolean;
      };
      is_existing_recruiter: {
        Args: { user_id: string };
        Returns: boolean;
      };
    };
  };
};
