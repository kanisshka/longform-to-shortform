/*
  What each account may do, and the minutes it has used (the `plans`, `profiles` and `usage` tables). Server code only: the
  rules themselves are in planRules.js.

  A video's minutes are written as "held" when its work starts, so that two videos started together cannot both slip under a
  limit. They become "used" when it gives a short, or "released" (not counted) when it fails.
*/
import path from "node:path";
import { expiryTimeFor } from "../expiry/trialExpiry.js";
import { adminSupabase, checked } from "../library/videos.js";
import { readVideoDuration } from "../viral-clip-detection/extractAudio.js";
import { getJobFolder, readJobJson, readJobJsonIfExists, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { DEFAULT_PLANS, planFromRow, TRIAL, whatIsLeft, whyNot } from "./planRules.js";

// The plan does not allow it. The message is a plain sentence for the user.
export class PlanLimit extends Error {
  userFacing = true;
}

// Testing only: with PLAN_TEST_MODE=on (.env.local) a plan can be chosen without paying, because there is no payment yet.
// Never set it on the live site: anyone could take the biggest plan for free.
export const planTesting = () => process.env.PLAN_TEST_MODE === "on";

const NO_TABLE = new Set(["PGRST205", "42P01"]); // the second SQL file has not been run

// The plans in the table, in their order. Null when the table has not been made: then nothing is limited.
export async function listPlans(db = adminSupabase()) {
  const { data, error } = await db.from("plans").select("*").order("position");
  if (error) {
    if (NO_TABLE.has(error.code)) return null;
    throw new Error(`The plans could not be read: ${error.message}`);
  }
  return data.map(planFromRow);
}

// For the pricing page: the plans it shows. The spare copy when the table cannot be read, so the page is never without them.
export async function pricingPlans(db) {
  try {
    const plans = await listPlans(db);
    if (plans) return plans.filter((plan) => plan.listed);
  } catch (error) {
    console.warn(error.message);
  }
  return DEFAULT_PLANS;
}

// What this person may do now: { plan, videosLeft, minutesLeft, working }, or null when plans are not set up. `working`
// says a video of theirs is being made. `exceptVideo` leaves one video's own minutes out, so trying it again is not counted
// against itself.
export async function accountFor(userId, { db = adminSupabase(), exceptVideo, now = new Date() } = {}) {
  // asked together, so a page waits for one answer and not three
  const [plans, profiles, usage] = await Promise.all([
    listPlans(db),
    db.from("profiles").select("plan").eq("id", userId),
    db.from("usage").select("video_id, state, plan, minutes, created_at").eq("owner_id", userId),
  ]);
  if (!plans) return null;
  const [profile] = checked(profiles);
  const rows = checked(usage);
  const plan = plans.find(({ id }) => id === profile?.plan) ?? plans.find(({ id }) => id === TRIAL);
  const others = rows.filter((row) => row.video_id !== exceptVideo);
  return { plan, ...whatIsLeft(plan, others, now), working: others.some((row) => row.state === "held") };
}

// Puts an account on a plan without payment. Only while testing, and only a plan the pricing page shows.
export async function choosePlan(userId, planId, { db = adminSupabase() } = {}) {
  if (!planTesting()) throw new PlanLimit("Payment isn't set up yet.");
  const plan = (await listPlans(db))?.find((one) => one.id === planId && one.listed);
  if (!plan) throw new PlanLimit("That plan is not available.");
  checked(await db.from("profiles").update({ plan: plan.id }).eq("id", userId));
}

const turns = new Map(); // user id -> the last start asked for

// One at a time for each person.
function inTurn(userId, work) {
  const next = (turns.get(userId) ?? Promise.resolve()).catch(() => {}).then(work);
  turns.set(userId, next);
  return next.finally(() => turns.get(userId) === next && turns.delete(userId));
}

/*
  Called when the work on a video starts ("Create shorts"). Checks the plan, holds the video's minutes, and writes into its
  job.json what it gets: how many shorts, our logo or not, and until when it is kept. Throws PlanLimit when the plan does not
  allow it. A video that is tried again is not counted twice.
*/
export function startOnPlan(jobId, userId, { db = adminSupabase(), now = new Date() } = {}) {
  return inTurn(userId, async () => {
    const account = await accountFor(userId, { db, exceptVideo: jobId, now });
    if (!account) return;
    const job = await readJobJson(jobId, "job.json");
    const [counted] = checked(await db.from("usage").select("state").eq("video_id", jobId));
    if (counted && counted.state !== "released" && job.limits) return;

    const seconds =
      (await readJobJsonIfExists(jobId, "audio.json"))?.durationSeconds ?? (await readVideoDuration(path.join(getJobFolder(jobId), job.videoFileName)));
    const problem = whyNot(account, seconds);
    if (problem) throw new PlanLimit(problem);

    const { plan } = account;
    const row = { owner_id: userId, video_id: jobId, minutes: Math.round((seconds / 60) * 100) / 100, plan: plan.id, state: "held", created_at: now.toISOString() };
    checked(await db.from("usage").upsert(row, { onConflict: "video_id" }));
    const expiresAt = expiryTimeFor(job.uploadedAt, plan.keepHours);
    await writeJobJson(jobId, "job.json", { ...job, plan: plan.id, expiresAt, limits: { maxShortsPerVideo: plan.shortsPerVideo, watermark: plan.watermark } });
    checked(await db.from("videos").update({ expires_at: expiresAt }).eq("id", jobId));
  });
}

// Hands a video's held minutes back: it gave nothing.
export async function releaseHeld(jobId, db = adminSupabase()) {
  checked(await db.from("usage").update({ state: "released" }).eq("video_id", jobId).eq("state", "held"));
}

// After work on a video, from what record.js writes down about it: { state } of the video and its shorts.
export async function settleUsage(jobId, { video, shorts }, db = adminSupabase()) {
  if (shorts.some((short) => short.state === "ready")) checked(await db.from("usage").update({ state: "used" }).eq("video_id", jobId).neq("state", "used"));
  else if (video.state === "failed" || video.state === "expired") await releaseHeld(jobId, db);
}
