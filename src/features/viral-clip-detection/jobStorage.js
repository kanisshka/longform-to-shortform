import { randomUUID } from "node:crypto";
import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

/*
  Every uploaded video gets its own "job" folder: storage/jobs/<jobId>/
  It holds the video and, in later steps, one file per processing step.
  This replaces a database for now.
*/
export const JOBS_FOLDER = path.join(process.cwd(), "storage", "jobs");

// Job ids are UUIDs we create ourselves. Checking the format means an id that
// came from a URL (e.g. "../../") can never point outside the jobs folder.
export const JOB_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function getJobFolder(jobId) {
  if (!JOB_ID_PATTERN.test(jobId)) {
    throw new Error(`Invalid job id: ${jobId}`);
  }
  return path.join(JOBS_FOLDER, jobId);
}

export async function createJobFolder() {
  const jobId = randomUUID();
  await mkdir(getJobFolder(jobId), { recursive: true });
  return jobId;
}

export async function writeJobJson(jobId, fileName, data) {
  const filePath = path.join(getJobFolder(jobId), fileName);
  await writeFile(filePath, JSON.stringify(data, null, 2));
}

export async function readJobJson(jobId, fileName) {
  const filePath = path.join(getJobFolder(jobId), fileName);
  return JSON.parse(await readFile(filePath, "utf8"));
}

// Like readJobJson, but gives null when the file doesn't exist (yet).
export async function readJobJsonIfExists(jobId, fileName) {
  try {
    return await readJobJson(jobId, fileName);
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

// Has this job saved the file yet? (For example transcript.json.)
export async function jobFileExists(jobId, fileName) {
  const filePath = path.join(getJobFolder(jobId), fileName);
  return access(filePath).then(
    () => true,
    () => false,
  );
}

// The job's details (what Step 1 saved in job.json), or null when there is no such job.
// Safe to call with an id taken from a URL.
export async function findJob(jobId) {
  return JOB_ID_PATTERN.test(jobId) ? readJobJsonIfExists(jobId, "job.json") : null;
}

// Deletes a video and everything made from it (its folder). The id is checked first, so only a folder inside storage/jobs can go.
export async function deleteJob(jobId) {
  await rm(getJobFolder(jobId), { recursive: true, force: true });
}
