import { beginFinalShort, finalStatusFileName, runFinalShort } from "../final-short/runFinalShort.js";
import { readStatus, writeStatus } from "../viral-clip-detection/jobStatus.js";
import { readJobJsonIfExists } from "../viral-clip-detection/jobStorage.js";
import { readShortsSettings } from "./shortsSettings.js";

/*
  "Create shorts": once the clips of a video are found, make the final short of every one of them, one after the other
  (they all use the same CPU, so doing several at once would only make each one slower).

  The progress is saved in shorts-batch-status.json, in the same form as every other status (see jobStatus.js):
    { state: "running", stage: "shorts", detail: { done: 2, total: 7, failed: 0, current: 3 } }
  `current` is the clip number (rank) of the short being made right now, so the page can show which one that is.
  A short that fails does not stop the others: it keeps its own status (and its own "Try again" on the page), and the batch
  counts it in `failed`. A short that is already made is not made again, so running this twice does no extra work.
*/
export const BATCH_STATUS_FILE = "shorts-batch-status.json";

// Called the moment a video is started with "Create shorts" (before its clips exist), so the page already knows shorts are coming
// and keeps watching. If the server stops meanwhile, readStatus reports it instead of leaving the page waiting for ever.
export async function markShortsComing(jobId) {
  await writeStatus(jobId, { state: "running", stage: "shorts", detail: { done: 0, total: 0, failed: 0 } }, BATCH_STATUS_FILE);
}

// Runs when the clips are found. Does nothing for a video that was not started with "Create shorts".
// `onShort(rank)` is told after each short is finished or has failed.
export async function makeAllShorts(jobId, { makeShort = defaultMakeShort, onShort = () => {} } = {}) {
  if (!(await readShortsSettings(jobId))) return;
  const clips = await readJobJsonIfExists(jobId, "clips.json");
  if (!clips?.clips?.length) {
    // The clips were not found (that failure is shown by the page), so no shorts are coming.
    await writeStatus(jobId, { state: "failed", stage: "shorts", error: "No clips were found.", detail: { done: 0, total: 0, failed: 0 } }, BATCH_STATUS_FILE);
    return;
  }

  const total = clips.clips.length;
  let done = 0;
  let failed = 0;
  let current; // the short being made
  const report = (state) => writeStatus(jobId, { state, stage: "shorts", detail: { done, total, failed, current } }, BATCH_STATUS_FILE);

  try {
    // One report before each short: it names that short, and counts the ones before it.
    for (const { rank } of clips.clips) {
      current = rank;
      await report("running");
      const result = await makeShort(jobId, rank);
      if (result === "failed") failed++;
      done++;
      onShort(rank);
    }
    current = undefined; // a key without a value is left out of the file
    await report("done");
  } catch (error) {
    console.error("Making all the shorts failed:", error);
    await writeStatus(jobId, { state: "failed", stage: "shorts", error: error.message, detail: { done, total, failed } }, BATCH_STATUS_FILE);
  }
}

// Makes one short. Returns "failed" when it could not be made (the reason is in that short's own status file).
async function defaultMakeShort(jobId, rank) {
  const started = await beginFinalShort(jobId, rank);
  if (!started) return "skipped"; // it is already being made, e.g. by a click on the page
  await runFinalShort(jobId, rank);
  return (await readStatus(jobId, finalStatusFileName(rank))).state === "failed" ? "failed" : "made";
}

// What the page needs: { state: "idle" | "running" | "done" | "failed", done, total, failed }, and `current` while one is being made.
// "idle" for a video without shorts settings.
export async function describeShortsBatch(jobId) {
  const status = await readStatus(jobId, BATCH_STATUS_FILE);
  const { done = 0, total = 0, failed = 0, current } = status.detail ?? {};
  return { state: status.state, done, total, failed, ...(status.state === "running" && current !== undefined && { current }), ...(status.error && { error: status.error }) };
}
