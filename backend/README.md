# Backend (Express API + Supabase PostgreSQL)

This folder contains the Phase 1 & Phase 2 Supabase PostgreSQL migrations, Row Level Security (RLS) policies, atomic vacancy-protection RPCs, and the Node.js + TypeScript + Express REST API server.

## 1. SQL Migrations (`supabase/migrations/`)

Run the migrations in exact order inside **Supabase Dashboard → SQL Editor** (or via `supabase db push` with the Supabase CLI). Never delete or skip earlier migrations:

1. `20261203000001_create_workers_and_recruiters.sql` — Phase 1: creates `public.workers` and `public.recruiters` tables, mutual-exclusivity helpers/triggers, and strict RLS.
2. `20261208000002_create_events.sql` — Phase 2 (depends on #1): creates `public.events` (`draft | published | cancelled | completed`), discovery indexes, and ownership-immutability triggers.
3. `20261208000003_create_job_roles.sql` — Phase 2 (depends on #2): creates `public.job_roles` with `required_workers > 0` and `pay_amount >= 0` constraints.
4. `20261208000004_create_applications.sql` — Phase 2 (depends on #3): creates `public.applications` with `UNIQUE (job_role_id, worker_id)`, `ON DELETE RESTRICT`, and capacity-reduction guards.
5. `20261208000005_add_marketplace_rls.sql` — Phase 2 (depends on #2–#4): enables & forces RLS and column-level privileges across `events`, `job_roles`, and `applications`.
6. `20261208000006_create_application_approval_function.sql` — Phase 2 (depends on #2–#5): creates atomic `FOR UPDATE` row-locked `approve_job_application`, `reject_job_application`, `get_job_role_vacancy_counts`, and `get_recruiter_applications`.

## 2. Environment Variables (`backend/.env`)

Copy `backend/.env.example` to `backend/.env` and configure:
```env
PORT=4000
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=
CORS_ORIGINS=http://localhost:8081
```
*(Normal backend database operations use the caller's Bearer JWT with `SUPABASE_ANON_KEY` so PostgreSQL RLS enforces permissions on every query.)*

## 3. Run & Test the Backend

```powershell
cd Project_Event\backend
npm.cmd install
npm.cmd run dev        # Starts Express server on http://localhost:4000
npm.cmd run typecheck  # TypeScript check
npm.cmd run build      # Compiles to dist/
npm.cmd test           # Runs RBAC, validation & SQL migration tests
```
