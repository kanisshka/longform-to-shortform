import { readStatus, writeStatus } from "../viral-clip-detection/jobStatus.js";
import { getJobFolder, jobFileExists, readJobJson, readJobJsonIfExists, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { rm } from "node:fs/promises";
import path from "node:path";
import { cutClip, getClipFileName } from "./cutClip.js";
import { HOOK_STAGES } from "./hookStages.js";
import { getHookVideoFileName, overlayHook } from "./overlayHook.js";
import { getHooksFileName, writeHooks } from "./writeHooks.js";

const statusFileName = (rank) => `hook-${rank}-status.json`;

// Each step reads what the one before saved and saves its own file (its `output`).
const STEPS = [
  { stage: "cutting", output: (rank) => getClipFileName(rank), run: (jobId, rank) => cutClip(jobId, rank) },
  { stage: "writing", output: (rank) => getHooksFileName(rank), run: (jobId, rank) => writeHooks(jobId, rank) },
  { stage: "overlaying", output: (rank) => getHookVideoFileName(rank), run: (jobId, rank) => overlayHook(jobId, rank) },
];

/*
  Hook Overlay, Step 4, part 1: mark one clip as "running", so the page shows progress at once.
  Returns false when that clip is already being made, so it is never made twice at the same time.
  `choice` (optional) switches to another of the written hooks: only the last step then has to run again.
*/
export async function beginHookOverlay(jobId, rank, choice) {
  const { state } = await readStatus(jobId, statusFileName(rank));
  if (state === "running") return false;

  if (choice !== undefined) await chooseHook(jobId, rank, choice);
  await writeStatus(jobId, { state: "running", stage: HOOK_STAGES[0].key }, statusFileName(rank));
  return true;
}

/*
  Step 4, part 2: run the steps for one clip: cut it, write the hooks, draw the hook.

  Like clip detection, a step whose file already exists is skipped, so "Try again" after a failure
  (for example the connection to Groq was down) starts where it stopped, and the clip is not cut a second time.
*/
export async function runHookOverlay(jobId, rank, steps = STEPS) {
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
    console.error(`Hook overlay for clip ${rank} failed during "${stage}":`, error);
    await writeStatus(jobId, { state: "failed", stage, error: error.message }, statusFileName(rank));
  }
}

/*
  Everything the page needs to know about one clip's hook video:
  its status, the hooks that were written, which one is drawn, and whether the finished video exists.
*/
export async function describeHook(jobId, rank) {
  const status = await readStatus(jobId, statusFileName(rank));
  const written = await readJobJsonIfExists(jobId, getHooksFileName(rank));
  const ready = status.state === "done" && (await jobFileExists(jobId, getHookVideoFileName(rank)));
  return { status, hooks: written?.hooks ?? [], chosen: written?.chosen ?? 0, ready };
}

// Does this video have a clip with this number? (The number comes from a URL, so it is checked.)
export async function clipExists(jobId, rank) {
  const clips = await readJobJsonIfExists(jobId, "clips.json");
  return Boolean(clips?.clips.some((clip) => clip.rank === rank));
}

// Switches which of the written hooks is drawn. Every finished video that has the old hook on it is deleted
// (the clip with the hook, and the final short, see features/final-short), so the next run draws the new one
// and nothing out of date is left to show.
export async function chooseHook(jobId, rank, choice) {
  const written = await readJobJson(jobId, getHooksFileName(rank)).catch(() => null);
  if (!written || !Number.isInteger(choice) || choice < 0 || choice >= written.hooks.length) {
    throw new Error("That hook does not exist.");
  }
  await writeJobJson(jobId, getHooksFileName(rank), { ...written, chosen: choice });
  for (const fileName of [getHookVideoFileName(rank), `final-${rank}.mp4`, `cover-${rank}.jpg`]) {
    await rm(path.join(getJobFolder(jobId), fileName), { force: true });
  }
}
