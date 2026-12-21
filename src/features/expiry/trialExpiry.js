import { readdir, rm } from "node:fs/promises";
import path from "node:path";
import { readStatus } from "../viral-clip-detection/jobStatus.js";
import { JOB_ID_PATTERN, JOBS_FOLDER, getJobFolder, jobFileExists, readJobJsonIfExists, writeJobJson } from "../viral-clip-detection/jobStorage.js";

/*
  Free-trial projects expire. A video added now gets `expiresAt` (24 hours later) in its job.json. After that moment everything made
  from it (the video, the clips, the shorts) is deleted, because there is not room to keep it. What stays is tiny: job.json (its name
  and dates), its poster picture, and expired.json, so My clips can still show the project, marked "Expired".

  Videos added before this existed have no `expiresAt`, so they never expire.
  A video that is still being worked on is left alone until it has finished, then it goes.
*/
export const TRIAL_HOURS = 24;
const KEEP = new Set(["job.json", "poster.jpg", "expired.json"]);

// When a video added at `uploadedAt` (an ISO date) expires, as an ISO date.
export function expiryTimeFor(uploadedAt, hours = TRIAL_HOURS) {
  return new Date(new Date(uploadedAt).getTime() + hours * 3600 * 1000).toISOString();
}

// Is it time? False for a video with no `expiresAt` (added before expiry existed).
export function isDue(job, now = new Date()) {
  const at = job?.expiresAt ? Date.parse(job.expiresAt) : NaN;
  return Number.isFinite(at) && at <= now.getTime();
}

// Has this video's files already been deleted?
export function isExpired(jobId) {
  return jobFileExists(jobId, "expired.json");
}

// Something (the clip finding, the batch of shorts, one short) is running right now for this video.
async function isBusy(jobId) {
  const names = (await readdir(getJobFolder(jobId)).catch(() => [])).filter((name) => name.endsWith("status.json"));
  for (const name of names) if ((await readStatus(jobId, name)).state === "running") return true;
  return false;
}

// Deletes everything but the few files that keep the card. Returns true when it did.
export async function expireJobNow(jobId, now = new Date()) {
  const folder = getJobFolder(jobId);
  for (const name of await readdir(folder)) if (!KEEP.has(name)) await rm(path.join(folder, name), { recursive: true, force: true });
  await writeJobJson(jobId, "expired.json", { expiredAt: now.toISOString() });
  return true;
}

// Expires one video if its time has come (and nothing is working on it). Returns true when it is expired, now or before.
export async function expireIfDue(jobId, now = new Date()) {
  if (!JOB_ID_PATTERN.test(jobId)) return false;
  if (await isExpired(jobId)) return true;
  const job = await readJobJsonIfExists(jobId, "job.json");
  if (!isDue(job, now) || (await isBusy(jobId))) return false;
  return expireJobNow(jobId, now);
}

// Goes through every video. Returns how many were expired just now.
export async function sweepExpiredJobs(now = new Date()) {
  let count = 0;
  for (const jobId of (await readdir(JOBS_FOLDER).catch(() => [])).filter((name) => JOB_ID_PATTERN.test(name))) {
    if (!(await isExpired(jobId)) && (await expireIfDue(jobId, now))) count++;
  }
  return count;
}
