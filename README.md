# CrewStage — Event Staffing Marketplace

Android, iOS, and local-preview Expo mobile application + Node.js/Express backend + Supabase PostgreSQL marketplace for connecting **Event Recruiters** with **Event Workers**.

## Project Structure

```text
Project_Event/
├── backend/
│   ├── src/
│   │   ├── config/          # Environment loader
│   │   ├── lib/             # Per-request RLS-scoped Supabase clients
│   │   ├── middleware/      # JWT auth, role guards, rate limiter, Zod validator, error handler
│   │   ├── modules/         # events, jobs, applications, profiles
│   │   ├── types/
│   │   ├── utils/
│   │   ├── app.ts
│   │   └── server.ts
│   ├── supabase/
│   │   ├── config.toml
│   │   ├── migrations/      # Numbered Phase 1 & Phase 2 SQL migrations (source of truth)
│   │   └── seed.sql
│   ├── tests/
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   ├── app/
│   │   ├── (auth)/          # login.tsx, register.tsx
│   │   ├── (dashboard)/     # worker.tsx, recruiter.tsx
│   │   ├── (worker)/        # jobs/[roleId].tsx, applications.tsx
│   │   └── (recruiter)/     # events/create.tsx, events/[eventId]/index.tsx, applications.tsx
│   ├── src/
│   │   ├── components/      # Reusable UI components & modals
│   │   ├── features/        # Worker filter modal & Recruiter role/application modules
│   │   ├── hooks/           # Auth context, GPS detector, debounce
│   │   ├── lib/             # Supabase client, API client, TanStack Query client
│   │   ├── schemas/         # Zod validation schemas
│   │   ├── services/        # Auth, profile, and marketplace REST API services
│   │   ├── constants/       # Design tokens & offline Tamil Nadu location dataset
│   │   ├── types/
│   │   └── utils/
│   ├── .env.example
│   └── package.json
│
└── README.md
```

---

## 1. Environment Variables

### Backend (`backend/.env`)
```env
PORT=4000
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=
CORS_ORIGINS=http://localhost:8081
```

### Frontend (`frontend/.env`)
```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
EXPO_PUBLIC_API_URL=http://localhost:4000
```
*(Never place `SUPABASE_SERVICE_ROLE_KEY` in `frontend/.env` or any `EXPO_PUBLIC_` variable.)*

---

## 2. Execute SQL Migrations in Supabase

Open **Supabase Dashboard → SQL Editor** and run all migrations in `backend/supabase/migrations/` in exact numbered order:

1. `20261203000001_create_workers_and_recruiters.sql` *(Phase 1)*
2. `20261208000002_create_events.sql` *(Phase 2)*
3. `20261208000003_create_job_roles.sql` *(Phase 2)*
4. `20261208000004_create_applications.sql` *(Phase 2)*
5. `20261208000005_add_marketplace_rls.sql` *(Phase 2)*
6. `20261208000006_create_application_approval_function.sql` *(Phase 2)*

*(Or run `supabase link --project-ref <ref>` and `supabase db push` from `backend/`.)*

For local development without email OTP, ensure **Authentication → Providers → Email → Confirm email** is turned **OFF** in Supabase Dashboard.

---

## 3. Run the Backend & Frontend Locally

### Start Backend API
```powershell
cd Project_Event\backend
npm.cmd install
npm.cmd run dev
```
The Express API runs on `http://localhost:4000` (`GET /health`).

### Start Expo Frontend
```powershell
cd Project_Event\frontend
npm.cmd install
npx.cmd expo start --web -c   # Browser preview on PC
# or: npx.cmd expo start      # Android emulator ('a'), iOS ('i'), or Expo Go QR
```

---

## 4. End-to-End Test Flow (1 Recruiter + 1 Worker)

1. **Register Recruiter**: Open app → Register as **Recruiter** (e.g., `Madurai`).
2. **Create & Publish Event**: On Recruiter Dashboard, tap **Create Event**, enter event details + location, add multiple roles (e.g., *Serving Staff* 10 workers ₹800, *Decoration Workers* 5 workers ₹1,000), and tap **Publish Event**.
3. **Logout & Register Worker**: Tap **Logout** → Register as **Worker** (e.g., `Kariapatti, Virudhunagar`).
4. **Discover & Apply**: On Worker Dashboard, search or filter by city/pay/role, open a job card, view details/directions, tap **Apply Now**, enter an optional note, and submit.
5. **Withdraw Test**: Open **My Applications**, confirm status is `Pending` (and optionally test **Withdraw** on another role).
6. **Approve / Reject**: Log back in as the **Recruiter**, open **Applications**, approve the worker (verify `approved_count` increments and concurrent over-approval past `required_workers` is rejected by PostgreSQL `FOR UPDATE` locking).

---

## 5. Run Automated Tests

```powershell
cd Project_Event\backend
npm.cmd test
```
To also run live PostgreSQL RLS + concurrent approval tests against your Supabase project, set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `TEST_RECRUITER_A_*`, `TEST_RECRUITER_B_*`, `TEST_WORKER_A_*`, and `TEST_WORKER_B_*` in `backend/.env` before running `npm.cmd test`.

---

## 6. Deploy Backend to Render

1. Create a new **Web Service** on Render connected to your Git repository.
2. Set **Root Directory** to `backend`.
3. **Build Command**: `npm install && npm run build`
4. **Start Command**: `npm start`
5. Add environment variables in Render (`PORT`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `CORS_ORIGINS`).
6. Set `EXPO_PUBLIC_API_URL` in `frontend/.env` (or EAS build secrets) to your Render HTTPS URL (or Cloudflare-proxied API domain).
