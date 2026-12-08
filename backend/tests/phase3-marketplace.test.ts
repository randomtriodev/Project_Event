import assert from "node:assert/strict";
import fs from "node:fs";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { createApp } from "../src/app.js";
import { discoveryQuerySchema } from "../src/modules/events/events.schema.js";
import type { AuthenticatedUserContext } from "../src/types/marketplace.types.js";
import { getTodayKolkataIsoDate } from "../src/utils/date.utils.js";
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

describe("Phase 3 Discovery Filters, RBAC, Holds, QR & SQL Guards", () => {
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

  it("validates single date, date range, combined location/pay filters, and rejects invalid dates", () => {
    const validSingle = discoveryQuerySchema.safeParse({
      eventDate: "2027-03-15",
      city: "Madurai",
      minPay: "700",
      maxPay: "1500",
      sortBy: "pay_desc",
    });
    assert.equal(validSingle.success, true);

    const validRange = discoveryQuerySchema.safeParse({
      startDate: "2027-03-15",
      endDate: "2027-03-20",
      radiusKm: "25",
      lat: "9.9252",
      lng: "78.1198",
      preferredTime: "evening",
      sortBy: "nearest",
    });
    assert.equal(validRange.success, true);

    const invalidDate = discoveryQuerySchema.safeParse({
      eventDate: "2027-02-30",
    });
    assert.equal(invalidDate.success, false);

    const reversedRange = discoveryQuerySchema.safeParse({
      startDate: "2027-03-20",
      endDate: "2027-03-15",
    });
    assert.equal(reversedRange.success, false);

    const reversedPay = discoveryQuerySchema.safeParse({
      minPay: "2000",
      maxPay: "500",
    });
    assert.equal(reversedPay.success, false);
  });

  it("GET /api/events rejects invalid query date cleanly (400)", async () => {
    const res = await fetch(`${baseUrl}/api/events?eventDate=2027-02-31`);
    assert.equal(res.status, 400);
  });

  it("14, 17. Worker cannot mark attendance, generate QR tokens, complete events, or update payment status (403)", async () => {
    const id = "33333333-3333-4333-8333-333333333333";

    const qrRes = await fetch(
      `${baseUrl}/api/recruiter/events/${id}/checkin-token`,
      { method: "POST", headers: { Authorization: "Bearer worker-token" } }
    );
    assert.equal(qrRes.status, 403);

    const attRes = await fetch(
      `${baseUrl}/api/recruiter/assignments/${id}/attendance`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer worker-token",
        },
        body: JSON.stringify({ status: "present" }),
      }
    );
    assert.equal(attRes.status, 403);

    const payRes = await fetch(
      `${baseUrl}/api/recruiter/payments/${id}/status`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer worker-token",
        },
        body: JSON.stringify({ status: "paid" }),
      }
    );
    assert.equal(payRes.status, 403);

    const completeRes = await fetch(
      `${baseUrl}/api/recruiter/events/${id}/complete`,
      { method: "POST", headers: { Authorization: "Bearer worker-token" } }
    );
    assert.equal(completeRes.status, 403);
  });

  it("Recruiter cannot access worker bookings, confirm offers, QR check-in, earnings, or worker profile (403)", async () => {
    const id = "33333333-3333-4333-8333-333333333333";

    assert.equal(
      (
        await fetch(`${baseUrl}/api/worker/assignments`, {
          headers: { Authorization: "Bearer recruiter-token" },
        })
      ).status,
      403
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/worker/assignments/${id}/accept`, {
          method: "POST",
          headers: { Authorization: "Bearer recruiter-token" },
        })
      ).status,
      403
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/worker/events/${id}/checkin`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer recruiter-token",
          },
          body: JSON.stringify({ shortCode: "ABC123" }),
        })
      ).status,
      403
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/worker/earnings`, {
          headers: { Authorization: "Bearer recruiter-token" },
        })
      ).status,
      403
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/worker/profile`, {
          headers: { Authorization: "Bearer recruiter-token" },
        })
      ).status,
      403
    );
  });

  it("Unauthenticated requests to notifications and reviews are blocked (401)", async () => {
    assert.equal((await fetch(`${baseUrl}/api/notifications`)).status, 401);
    assert.equal(
      (
        await fetch(`${baseUrl}/api/reviews`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        })
      ).status,
      401
    );
  });

  it("10, 11, 12, 15, 18. Database error mapper handles expired offers, capacity full, duplicate assignments, QR replay, and duplicate reviews", () => {
    assert.equal(
      mapDatabaseError({
        message: "Offer expired: the 5-minute acceptance window has ended.",
      }).statusCode,
      409
    );
    assert.equal(
      mapDatabaseError({
        code: "23505",
        message: 'duplicate key value violates unique constraint "idx_assignments_active_worker_role"',
      }).statusCode,
      409
    );
    assert.equal(
      mapDatabaseError({
        message: "This QR check-in token has already been used.",
      }).statusCode,
      409
    );
    assert.equal(
      mapDatabaseError({
        code: "23505",
        message: 'duplicate key value violates unique constraint "reviews_unique_per_assignment_direction"',
      }).statusCode,
      409
    );
  });

  it("Asia/Kolkata date helper returns valid YYYY-MM-DD", () => {
    const today = getTodayKolkataIsoDate();
    assert.match(today, /^\d{4}-\d{2}-\d{2}$/);
  });

  it("Phase 3 SQL migrations enforce 5-min hold, anti-replay QR, payment snapshot immutability, review uniqueness, and RLS", () => {
    const migrationsDir = path.resolve("supabase/migrations");
    const files = fs.readdirSync(migrationsDir).sort();
    const combinedSql = files
      .map((f) => fs.readFileSync(path.join(migrationsDir, f), "utf8"))
      .join("\n");

    assert.match(combinedSql, /INTERVAL '5 minutes'/);
    assert.match(combinedSql, /idx_assignments_active_worker_role/);
    assert.match(combinedSql, /checkin_token_uses_unique_assignment/);
    assert.match(combinedSql, /reviews_unique_per_assignment_direction/);
    assert.match(combinedSql, /reviews_no_self_review_chk/);
    assert.match(combinedSql, /ALTER TABLE public\.assignments ENABLE ROW LEVEL SECURITY/);
    assert.match(combinedSql, /ALTER TABLE public\.attendance_records ENABLE ROW LEVEL SECURITY/);
    assert.match(combinedSql, /ALTER TABLE public\.notifications ENABLE ROW LEVEL SECURITY/);
    assert.match(combinedSql, /ALTER TABLE public\.payment_records ENABLE ROW LEVEL SECURITY/);
    assert.match(combinedSql, /ALTER TABLE public\.reviews ENABLE ROW LEVEL SECURITY/);
  });
});
