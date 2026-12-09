import { cutClip, getClipFileName } from "../hook-overlay/cutClip.js";
import { readStatus, writeStatus } from "../viral-clip-detection/jobStatus.js";
import { jobFileExists, readJobJsonIfExists } from "../viral-clip-detection/jobStorage.js";
import { detectFaces, getReframePlanFileName } from "./detectFaces.js";
import { getReframeVideoFileName, renderReframe } from "./renderReframe.js";
import { REFRAME_STAGES } from "./reframeStages.js";

const statusFileName = (rank) => `reframe-${rank}-status.json`;

// Each step reads what the one before saved and saves its own file (its `output`).
// The clip may already have been cut for the hook overlay; then that step is skipped.
const STEPS = [
  { stage: "cutting", output: (rank) => getClipFileName(rank), run: (jobId, rank) => cutClip(jobId, rank) },
  { stage: "detecting", output: (rank) => getReframePlanFileName(rank), run: (jobId, rank) => detectFaces(jobId, rank) },
  { stage: "rendering", output: (rank) => getReframeVideoFileName(rank), run: (jobId, rank) => renderReframe(jobId, rank) },
];

/*
  AI Reframe, Step 4, part 1: mark one clip as "running", so the page shows progress at once.
  Returns false when that clip is already being reframed.
*/
export async function beginReframe(jobId, rank) {
  const { state } = await readStatus(jobId, statusFileName(rank));
  if (state === "running") return false;

  await writeStatus(jobId, { state: "running", stage: REFRAME_STAGES[0].key }, statusFileName(rank));
  return true;
}

/*
  Step 4, part 2: run the steps for one clip. As everywhere else, a step whose file already exists is skipped,
  so "Try again" after a failure continues where it stopped.
*/
export async function runReframe(jobId, rank, steps = STEPS) {
  let stage = steps[0].stage;

  try {
    for (const step of steps) {
      if (await jobFileExists(jobId, step.output(rank))) continue;

      stage = step.stage;
      await writeStatus(jobId, { state: "running", stage }, statusFileName(rank));
      await step.run(jobId, rank);
    }
    await writeStatus(jobId, { state: "done" }, statusFileName(rank));
  } catch (error) {
    console.error(`Reframe of clip ${rank} failed during "${stage}":`, error);
    await writeStatus(jobId, { state: "failed", stage, error: error.message }, statusFileName(rank));
  }
}

/*
  What the page needs to know about one clip's vertical video: its status, whether the video exists,
  and how the speaker was followed ("tracked" = the window followed a face, "centered" = no face found, so the middle was cropped).
*/
export async function describeReframe(jobId, rank) {
  const status = await readStatus(jobId, statusFileName(rank));
  const plan = await readJobJsonIfExists(jobId, getReframePlanFileName(rank));
  const ready = status.state === "done" && (await jobFileExists(jobId, getReframeVideoFileName(rank)));
  return {
    status,
    ready,
    mode: plan?.mode ?? null,
    facesFoundShare: plan?.facesFoundShare ?? null,
  };
}
