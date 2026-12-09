// Only for the automatic tests: runs `runTest` with a new, empty job folder, and deletes the folder afterwards.
import { rm } from "node:fs/promises";
import { createJobFolder, getJobFolder } from "./jobStorage.js";

export async function withTempJob(runTest) {
  const jobId = await createJobFolder();
  try {
    await runTest(jobId);
  } finally {
    await rm(getJobFolder(jobId), { recursive: true, force: true });
  }
}
