import assert from "node:assert/strict";
import fs from "node:fs";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { createApp } from "../src/app.js";
import { createEventSchema } from "../src/modules/events/events.schema.js";
import { createJobRoleSchema } from "../src/modules/jobs/jobs.schema.js";
import type { AuthenticatedUserContext } from "../src/types/marketplace.types.js";
import { mapDatabaseError } from "../src/utils/errors.js";

const WORKER_USER: AuthenticatedUserContext = {
  userId: "11111111-1111-4111-8111-111111111111",
  email: "worker@example.com",
  role: "worker",
  fullName: "Arun Worker",
  location: "Madurai",
  accessToken: "worker-token",
};

const RECRUITER_USER: AuthenticatedUserContext = {
  userId: "22222222-2222-4222-8222-222222222222",
  email: "recruiter@example.com",
  role: "recruiter",
  fullName: "Priya Recruiter",
  location: "Chennai",
  accessToken: "recruiter-token",
};

let baseUrl = "";
let server: ReturnType<ReturnType<typeof createApp>["listen"]>;

describe("Phase 2 API RBAC, Validation & SQL Migration Guards", () => {
  before(async () => {
    const app = createApp({
      async verifyToken(token) {
        if (token === "worker-token") return WORKER_USER;
        if (token === "recruiter-token") return RECRUITER_USER;
        throw new Error("Invalid test token");
      },
    });

    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it("blocks unauthenticated requests to protected endpoints (401)", async () => {
    const res = await fetch(`${baseUrl}/api/recruiter/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(res.status, 401);
  });

  it("1. Worker cannot create an event (403)", async () => {
    const res = await fetch(`${baseUrl}/api/recruiter/events`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer worker-token",
      },
      body: JSON.stringify({
        eventName: "Unauthorized Event",
        address: "10 Anna Salai",
        city: "Chennai",
        eventDate: "2027-05-01",
        startTime: "09:00",
        endTime: "17:00",
      }),
    });
    assert.equal(res.status, 403);
  });

  it("2. Recruiter cannot submit a worker application (403)", async () => {
    const res = await fetch(
      `${baseUrl}/api/worker/roles/33333333-3333-4333-8333-333333333333/applications`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer recruiter-token",
        },
        body: JSON.stringify({ applicationMessage: "Should be blocked" }),
      }
    );
    assert.equal(res.status, 403);
  });

  it("3. Worker cannot edit an event (403)", async () => {
    const res = await fetch(
      `${baseUrl}/api/recruiter/events/33333333-3333-4333-8333-333333333333`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer worker-token",
        },
        body: JSON.stringify({ eventName: "Tampered" }),
      }
    );
    assert.equal(res.status, 403);
  });

  it("6. Worker cannot approve or reject an application (403)", async () => {
    const approveRes = await fetch(
      `${baseUrl}/api/recruiter/applications/33333333-3333-4333-8333-333333333333/approve`,
      {
        method: "POST",
        headers: { Authorization: "Bearer worker-token" },
      }
    );
    assert.equal(approveRes.status, 403);

    const rejectRes = await fetch(
      `${baseUrl}/api/recruiter/applications/33333333-3333-4333-8333-333333333333/reject`,
      {
        method: "POST",
        headers: { Authorization: "Bearer worker-token" },
      }
    );
    assert.equal(rejectRes.status, 403);
  });

  it("Recruiter cannot access worker application listing or withdrawal (403)", async () => {
    const listRes = await fetch(`${baseUrl}/api/worker/applications`, {
      headers: { Authorization: "Bearer recruiter-token" },
    });
    assert.equal(listRes.status, 403);

    const withdrawRes = await fetch(
      `${baseUrl}/api/worker/applications/33333333-3333-4333-8333-333333333333/withdraw`,
      {
        method: "POST",
        headers: { Authorization: "Bearer recruiter-token" },
      }
    );
    assert.equal(withdrawRes.status, 403);
  });

  it("Event & role Zod schemas reject invalid time range, zero workers, negative pay, and publishing without roles", () => {
    const badTime = createEventSchema.safeParse({
      eventName: "Expo",
      address: "100 Feet Road",
      city: "Coimbatore",
      eventDate: "2027-06-15",
      startTime: "18:00",
      endTime: "10:00",
    });
    assert.equal(badTime.success, false);

    const publishNoRoles = createEventSchema.safeParse({
      eventName: "Expo",
      address: "100 Feet Road",
      city: "Coimbatore",
      eventDate: "2027-06-15",
      startTime: "09:00",
      endTime: "17:00",
      publishImmediately: true,
      roles: [],
    });
    assert.equal(publishNoRoles.success, false);

    const badRole = createJobRoleSchema.safeParse({
      roleTitle: "Serving Staff",
      requiredWorkers: 0,
      payAmount: -50,
    });
    assert.equal(badRole.success, false);
  });

  it("Database error mapper converts duplicate applications, vacancy overflow, and RLS errors into proper HTTP codes", () => {
    const dupErr = mapDatabaseError({
      code: "23505",
      message: 'duplicate key value violates unique constraint "applications_unique_worker_role"',
    });
    assert.equal(dupErr.statusCode, 409);

    const fullErr = mapDatabaseError({
      message: "Vacancy limit reached: all 10 positions for this role are already approved.",
    });
    assert.equal(fullErr.statusCode, 409);

    const rlsErr = mapDatabaseError({
      message: "new row violates row-level security policy for table events",
    });
    assert.equal(rlsErr.statusCode, 403);
  });

  it("SQL migrations enforce RLS, uniqueness, atomic FOR UPDATE approval lock, and ON DELETE RESTRICT", () => {
    const migrationsDir = path.resolve("supabase/migrations");
    const files = fs.readdirSync(migrationsDir).sort();
    const combinedSql = files
      .map((f) => fs.readFileSync(path.join(migrationsDir, f), "utf8"))
      .join("\n");

    assert.match(combinedSql, /ALTER TABLE public\.events ENABLE ROW LEVEL SECURITY/);
    assert.match(combinedSql, /ALTER TABLE public\.job_roles ENABLE ROW LEVEL SECURITY/);
    assert.match(combinedSql, /ALTER TABLE public\.applications ENABLE ROW LEVEL SECURITY/);
    assert.match(combinedSql, /UNIQUE\s*\(\s*job_role_id\s*,\s*worker_id\s*\)/);
    assert.match(combinedSql, /ON DELETE RESTRICT/);
    assert.match(combinedSql, /FOR UPDATE/);
    assert.match(combinedSql, /approve_job_application/);
  });
});
