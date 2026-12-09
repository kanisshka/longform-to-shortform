import { cutClip, getClipFileName } from "../hook-overlay/cutClip.js";
import { overlayHook } from "../hook-overlay/overlayHook.js";
import { chooseHook } from "../hook-overlay/runHookOverlay.js";
import { getHooksFileName, writeHooks } from "../hook-overlay/writeHooks.js";
import { detectFaces, getReframePlanFileName } from "../reframe/detectFaces.js";
import { getReframeVideoFileName, renderReframe } from "../reframe/renderReframe.js";
import { readStatus, writeStatus } from "../viral-clip-detection/jobStatus.js";
import { jobFileExists, readJobJsonIfExists } from "../viral-clip-detection/jobStorage.js";

/*
  The final short: Clip Detection's clip, made vertical by AI Reframe, with Hook Overlay's hook drawn on top.
  It has no logic of its own. It runs the steps of the other features in order and keeps their files:
  a clip that was already cut, a hook that was already written or a vertical video that was already made is used as it is.
*/
export function getFinalVideoFileName(rank) {
  return `final-${rank}.mp4`;
}

const statusFileName = (rank) => `final-${rank}-status.json`;

const STEPS = [
  { stage: "cutting", output: getClipFileName, run: (jobId, rank) => cutClip(jobId, rank) },
  { stage: "detecting", output: getReframePlanFileName, run: (jobId, rank) => detectFaces(jobId, rank) },
  { stage: "rendering", output: getReframeVideoFileName, run: (jobId, rank) => renderReframe(jobId, rank) },
  { stage: "writing", output: getHooksFileName, run: (jobId, rank) => writeHooks(jobId, rank) },
  {
    stage: "overlaying",
    output: getFinalVideoFileName,
    // The hook is drawn on the vertical video, not on the plain clip.
    run: (jobId, rank) =>
      overlayHook(jobId, rank, { sourceFileName: getReframeVideoFileName(rank), outputFileName: getFinalVideoFileName(rank) }),
  },
];

// Step 1: mark the clip as "running" so the page shows progress at once. False when it already is.
// `choice` (optional) switches to another written hook, so only the last step has to run again.
export async function beginFinalShort(jobId, rank, choice) {
  const { state } = await readStatus(jobId, statusFileName(rank));
  if (state === "running") return false;

  if (choice !== undefined) await chooseHook(jobId, rank, choice);
  await writeStatus(jobId, { state: "running", stage: STEPS[0].stage }, statusFileName(rank));
  return true;
}

// Step 2: run the steps. A step whose file already exists is skipped, so "Try again" continues where it stopped.
export async function runFinalShort(jobId, rank, steps = STEPS) {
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
    console.error(`Final short of clip ${rank} failed during "${stage}":`, error);
    await writeStatus(jobId, { state: "failed", stage, error: error.message }, statusFileName(rank));
  }
}

// What the page needs: the status, the hooks that were written, which one is drawn, and whether the final video exists.
export async function describeFinalShort(jobId, rank) {
  const status = await readStatus(jobId, statusFileName(rank));
  const written = await readJobJsonIfExists(jobId, getHooksFileName(rank));
  const ready = status.state === "done" && (await jobFileExists(jobId, getFinalVideoFileName(rank)));
  return { status, hooks: written?.hooks ?? [], chosen: written?.chosen ?? 0, ready };
}
