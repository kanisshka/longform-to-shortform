// Automatic tests for the plan checks against the tables. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { readJobJson, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { withTempJob } from "../viral-clip-detection/withTempJob.js";
import { accountFor, choosePlan, listPlans, PlanLimit, pricingPlans, releaseHeld, settleUsage, startOnPlan } from "./account.js";
import { DEFAULT_PLANS } from "./planRules.js";

const ROWS = DEFAULT_PLANS.map((plan) => ({
  id: plan.id,
  name: plan.name,
  price_usd: plan.price,
  minutes_per_month: plan.minutesPerMonth,
  videos_ever: plan.videosEver,
  max_video_minutes: plan.maxVideoMinutes,
  shorts_per_video: plan.shortsPerVideo,
  shorts_text: plan.shortsText,
  keep_hours: plan.keepHours,
  watermark: plan.watermark,
  on_sale: plan.onSale,
  listed: plan.listed,
}));

// Stands in for Supabase's tables: just enough of its way of asking.
function fakeDb({ plan = "free", usage = [], missing = false } = {}) {
  const tables = { plans: ROWS, profiles: [{ id: "me", plan }], usage, videos: [] };
  const from = (table) => {
    const tests = [];
    let change = null;
    const matching = () => tables[table].filter((row) => tests.every((one) => one(row)));
    const answer = () => {
      if (table === "plans" && missing) return { data: null, error: { code: "PGRST205", message: "no such table" } };
      const rows = matching();
      if (change) rows.forEach((row) => Object.assign(row, change));
      return { data: rows.map((row) => ({ ...row })), error: null };
    };
    const query = {
      select: () => query,
      order: () => query,
      eq: (column, value) => (tests.push((row) => row[column] === value), query),
      neq: (column, value) => (tests.push((row) => row[column] !== value), query),
      update: (values) => ((change = values), query),
      upsert: async (row) => {
        const old = tables[table].find((one) => one.video_id === row.video_id);
        if (old) Object.assign(old, row);
        else tables[table].push({ ...row });
        return { error: null };
      },
      then: (done, failed) => Promise.resolve(answer()).then(done, failed),
    };
    return query;
  };
  return { tables, from };
}

async function addedVideo(jobId, minutes) {
  await writeJobJson(jobId, "job.json", { jobId, videoFileName: "video.mp4", uploadedAt: "2026-12-10T00:00:00.000Z", expiresAt: "2026-12-11T00:00:00.000Z" });
  await writeJobJson(jobId, "audio.json", { durationSeconds: minutes * 60 });
}

const NOW = new Date("2026-12-10T01:00:00.000Z");

test("without the plans table nothing is limited, and the pricing page uses the spare copy", async () => {
  const db = fakeDb({ missing: true });
  assert.equal(await listPlans(db), null);
  assert.equal(await accountFor("me", { db }), null);
  assert.equal(await pricingPlans(db), DEFAULT_PLANS);
  await withTempJob(async (jobId) => {
    await addedVideo(jobId, 500);
    await startOnPlan(jobId, "me", { db });
    assert.deepEqual(db.tables.usage, []);
  });
});

test("starting a trial video holds its minutes and writes what it gets", async () => {
  await withTempJob(async (jobId) => {
    await addedVideo(jobId, 12.5);
    const db = fakeDb();
    await startOnPlan(jobId, "me", { db, now: NOW });
    assert.deepEqual(db.tables.usage, [{ owner_id: "me", video_id: jobId, minutes: 12.5, plan: "free", state: "held", created_at: NOW.toISOString() }]);
    const job = await readJobJson(jobId, "job.json");
    assert.deepEqual([job.plan, job.limits, job.expiresAt], ["free", { maxShortsPerVideo: 5, watermark: true }, "2026-12-11T00:00:00.000Z"]);

    await startOnPlan(jobId, "me", { db, now: new Date("2027-01-05T00:00:00.000Z") }); // tried again: counted once
    assert.equal(db.tables.usage.length, 1);
    assert.equal(db.tables.usage[0].created_at, NOW.toISOString());
  });
});

test("a second trial video, or one that is too long, is refused and nothing is written", async () => {
  await withTempJob(async (jobId) => {
    await addedVideo(jobId, 25);
    const db = fakeDb();
    await assert.rejects(startOnPlan(jobId, "me", { db, now: NOW }), (error) => error instanceof PlanLimit && /up to 20 minutes/.test(error.message));
    assert.deepEqual(db.tables.usage, []);
  });
  await withTempJob(async (jobId) => {
    await addedVideo(jobId, 5);
    const db = fakeDb({ usage: [{ owner_id: "me", video_id: "another", state: "used", plan: "free", minutes: 3, created_at: NOW.toISOString() }] });
    await assert.rejects(startOnPlan(jobId, "me", { db, now: NOW }), /used your free trial/);
    assert.equal((await readJobJson(jobId, "job.json")).limits, undefined);
  });
});

test("two videos started together cannot both take the last minutes", async () => {
  await withTempJob(async (first) => {
    await withTempJob(async (second) => {
      await addedVideo(first, 25);
      await addedVideo(second, 25);
      const db = fakeDb({ plan: "starter", usage: [{ owner_id: "me", video_id: "old", state: "used", plan: "starter", minutes: 50, created_at: NOW.toISOString() }] });
      const results = await Promise.allSettled([startOnPlan(first, "me", { db, now: NOW }), startOnPlan(second, "me", { db, now: NOW })]);
      assert.deepEqual(results.map((result) => result.status), ["fulfilled", "rejected"]);
      assert.match(results[1].reason.message, /You have 5 minutes left/);
      const job = await readJobJson(first, "job.json");
      assert.deepEqual([job.limits, job.expiresAt], [{ maxShortsPerVideo: 10, watermark: false }, "2026-12-13T00:00:00.000Z"]);
    });
  });
});

test("held minutes become used with the first short, and are handed back when the video gives none", async () => {
  const held = () => fakeDb({ usage: [{ owner_id: "me", video_id: "v", state: "held", plan: "free", minutes: 3 }] });
  const state = async (video, shorts) => {
    const db = held();
    await settleUsage("v", { video: { state: video }, shorts: shorts.map((one) => ({ state: one })) }, db);
    return db.tables.usage[0].state;
  };
  assert.equal(await state("processing", ["making", "ready"]), "used");
  assert.equal(await state("processing", ["making"]), "held");
  assert.equal(await state("ready", ["failed"]), "held", "its shorts can still be tried again");
  assert.equal(await state("failed", []), "released");
  assert.equal(await state("expired", []), "released");

  const db = held();
  db.tables.usage[0].state = "used";
  await releaseHeld("v", db);
  assert.equal(db.tables.usage[0].state, "used", "a video that gave shorts stays counted when deleted");
});

test("a plan can be chosen without paying only while testing, and only a listed one", async () => {
  const before = process.env.PLAN_TEST_MODE;
  try {
    delete process.env.PLAN_TEST_MODE;
    const db = fakeDb();
    await assert.rejects(choosePlan("me", "studio", { db }), PlanLimit); // no payment yet
    assert.equal(db.tables.profiles[0].plan, "free");

    process.env.PLAN_TEST_MODE = "on";
    await choosePlan("me", "studio", { db });
    assert.equal(db.tables.profiles[0].plan, "studio");
    await assert.rejects(choosePlan("me", "team", { db }), /not available/); // not on the pricing page
  } finally {
    if (before === undefined) delete process.env.PLAN_TEST_MODE;
    else process.env.PLAN_TEST_MODE = before;
  }
});
