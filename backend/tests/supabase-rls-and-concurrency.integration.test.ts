import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createClient } from "@supabase/supabase-js";
import "dotenv/config";

/**
 * Live Supabase RLS & Concurrency Integration Tests.
 *
 * Set these environment variables in `backend/.env` (or CI secrets) to run
 * against a live Supabase project with all migrations applied:
 *   SUPABASE_URL
 *   SUPABASE_ANON_KEY
 *   TEST_RECRUITER_A_EMAIL / TEST_RECRUITER_A_PASSWORD
 *   TEST_RECRUITER_B_EMAIL / TEST_RECRUITER_B_PASSWORD
 *   TEST_WORKER_A_EMAIL    / TEST_WORKER_A_PASSWORD
 *   TEST_WORKER_B_EMAIL    / TEST_WORKER_B_PASSWORD
 */
const url = process.env.SUPABASE_URL?.trim();
const anonKey = process.env.SUPABASE_ANON_KEY?.trim();
const recA = {
  email: process.env.TEST_RECRUITER_A_EMAIL?.trim(),
  password: process.env.TEST_RECRUITER_A_PASSWORD?.trim(),
};
const recB = {
  email: process.env.TEST_RECRUITER_B_EMAIL?.trim(),
  password: process.env.TEST_RECRUITER_B_PASSWORD?.trim(),
};
const wrkA = {
  email: process.env.TEST_WORKER_A_EMAIL?.trim(),
  password: process.env.TEST_WORKER_A_PASSWORD?.trim(),
};
const wrkB = {
  email: process.env.TEST_WORKER_B_EMAIL?.trim(),
  password: process.env.TEST_WORKER_B_PASSWORD?.trim(),
};

const hasLiveFixtures = Boolean(
  url &&
    anonKey &&
    recA.email &&
    recA.password &&
    recB.email &&
    recB.password &&
    wrkA.email &&
    wrkA.password &&
    wrkB.email &&
    wrkB.password
);

async function signInAs(email: string, password: string) {
  const client = createClient(url!, anonKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signInWithPassword({
    email,
    password,
  });
  assert.ifError(error);
  assert.ok(data.user);
  return { client, userId: data.user.id };
}

describe("Live Supabase PostgreSQL RLS & Concurrent Approval Integration", () => {
  it(
    "enforces all 12 Phase 2 RLS, ownership, duplicate, and concurrent capacity rules",
    { skip: !hasLiveFixtures },
    async () => {
      const aRec = await signInAs(recA.email!, recA.password!);
      const bRec = await signInAs(recB.email!, recB.password!);
      const aWrk = await signInAs(wrkA.email!, wrkA.password!);
      const bWrk = await signInAs(wrkB.email!, wrkB.password!);

      const futureDate = new Date(Date.now() + 14 * 86400000)
        .toISOString()
        .slice(0, 10);

      // 1. Worker cannot create an event
      const workerEventRes = await aWrk.client.from("events").insert({
        recruiter_id: aWrk.userId,
        event_name: "Blocked Worker Event",
        address: "1 Main Rd",
        city: "Madurai",
        event_date: futureDate,
        start_time: "09:00",
        end_time: "17:00",
      });
      assert.ok(workerEventRes.error);

      // Create draft event as Recruiter A with required_workers = 1
      const { data: draftEvent, error: evErr } = await aRec.client
        .from("events")
        .insert({
          recruiter_id: aRec.userId,
          event_name: "RLS Integration Event",
          address: "22 Bypass Road",
          city: "Madurai",
          event_date: futureDate,
          start_time: "10:00",
          end_time: "18:00",
          status: "draft",
        })
        .select("*")
        .single();
      assert.ifError(evErr);

      const { data: roleRow, error: roleErr } = await aRec.client
        .from("job_roles")
        .insert({
          event_id: draftEvent.id,
          role_title: "Serving Staff",
          required_workers: 1,
          pay_amount: 900,
        })
        .select("*")
        .single();
      assert.ifError(roleErr);

      // 8. Worker cannot apply to unpublished (draft) event
      const draftApply = await aWrk.client.from("applications").insert({
        job_role_id: roleRow.id,
        worker_id: aWrk.userId,
        status: "pending",
      });
      assert.ok(draftApply.error);

      // 3 & 4. Worker and Recruiter B cannot edit Recruiter A's event
      const workerEdit = await aWrk.client
        .from("events")
        .update({ event_name: "Hacked" })
        .eq("id", draftEvent.id)
        .select("*");
      assert.equal(workerEdit.data?.length ?? 0, 0);

      const recBEdit = await bRec.client
        .from("events")
        .update({ event_name: "Hacked B" })
        .eq("id", draftEvent.id)
        .select("*");
      assert.equal(recBEdit.data?.length ?? 0, 0);

      // Publish event
      const { error: pubErr } = await aRec.client
        .from("events")
        .update({ status: "published" })
        .eq("id", draftEvent.id);
      assert.ifError(pubErr);

      // 2. Recruiter cannot submit a worker application
      const recApply = await aRec.client.from("applications").insert({
        job_role_id: roleRow.id,
        worker_id: aRec.userId,
        status: "pending",
      });
      assert.ok(recApply.error);

      // Worker A & Worker B apply
      const { data: appA, error: appAErr } = await aWrk.client
        .from("applications")
        .insert({
          job_role_id: roleRow.id,
          worker_id: aWrk.userId,
          status: "pending",
        })
        .select("*")
        .single();
      assert.ifError(appAErr);

      const { data: appB, error: appBErr } = await bWrk.client
        .from("applications")
        .insert({
          job_role_id: roleRow.id,
          worker_id: bWrk.userId,
          status: "pending",
        })
        .select("*")
        .single();
      assert.ifError(appBErr);

      // 7. Duplicate application rejected
      const dupApply = await aWrk.client.from("applications").insert({
        job_role_id: roleRow.id,
        worker_id: aWrk.userId,
        status: "pending",
      });
      assert.ok(dupApply.error);

      // 5. Worker A cannot read Worker B's application
      const readOther = await aWrk.client
        .from("applications")
        .select("*")
        .eq("id", appB.id);
      assert.equal(readOther.data?.length ?? 0, 0);

      // 6. Worker cannot approve an application
      const workerApprove = await aWrk.client.rpc("approve_job_application", {
        p_application_id: appA.id,
      });
      assert.ok(workerApprove.error);

      // 12. Recruiter B cannot approve Recruiter A's application
      const recBApprove = await bRec.client.rpc("approve_job_application", {
        p_application_id: appA.id,
      });
      assert.ok(recBApprove.error);

      // 10 & 11. Simultaneous approval requests for required_workers = 1 -> exactly ONE succeeds
      const [res1, res2] = await Promise.all([
        aRec.client.rpc("approve_job_application", { p_application_id: appA.id }),
        aRec.client.rpc("approve_job_application", { p_application_id: appB.id }),
      ]);
      const successes = [res1, res2].filter((r) => !r.error);
      const failures = [res1, res2].filter((r) => Boolean(r.error));
      assert.equal(successes.length, 1);
      assert.equal(failures.length, 1);

      // 9. Cancel event -> subsequent applications rejected
      await aRec.client
        .from("events")
        .update({ status: "cancelled" })
        .eq("id", draftEvent.id);

      const cancelledApply = await aWrk.client.from("applications").insert({
        job_role_id: roleRow.id,
        worker_id: aWrk.userId,
        status: "pending",
      });
      assert.ok(cancelledApply.error);
    }
  );
});
