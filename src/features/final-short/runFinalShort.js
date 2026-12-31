import { stat } from "node:fs/promises";
import path from "node:path";
import { burnCaptions, getCaptionedVideoFileName } from "../captions/burnCaptions.js";
import { chooseCaptionPosition, chooseCaptionStyle, getCaptionPosition, getCaptionStyleId } from "../captions/captionChoice.js";
import { cutClip, getClipFileName, getCutsFileName } from "../hook-overlay/cutClip.js";
import { getCoverFileName, overlayHook } from "../hook-overlay/overlayHook.js";
import { chooseHookPosition, chooseHookStyle, getHookPosition, getHookStyleId } from "../hook-overlay/hookStyleChoice.js";
import { HOOK_OFF } from "../hook-overlay/hookStylePresets.js";
import { chooseHook } from "../hook-overlay/runHookOverlay.js";
import { getHooksFileName, writeHooks } from "../hook-overlay/writeHooks.js";
import { detectFaces, getReframePlanFileName } from "../reframe/detectFaces.js";
import { getReframeVideoFileName, renderReframe } from "../reframe/renderReframe.js";
import { readStatus, writeStatus } from "../viral-clip-detection/jobStatus.js";
import { getJobFolder, jobFileExists, readJobJsonIfExists } from "../viral-clip-detection/jobStorage.js";

/*
  The final short: Clip Detection's clip, made vertical by AI Reframe, with word-by-word captions, and Hook Overlay's hook drawn on top.
  It has no logic of its own. It runs the steps of the other features in order and keeps their files:
  a clip that was already cut, a hook that was already written or a vertical video that was already made is used as it is.
*/
export function getFinalVideoFileName(rank) {
  return `final-${rank}.mp4`;
}

export const finalStatusFileName = (rank) => `final-${rank}-status.json`;

const STEPS = [
  { stage: "cutting", output: getClipFileName, run: (jobId, rank) => cutClip(jobId, rank) },
  { stage: "detecting", output: getReframePlanFileName, run: (jobId, rank) => detectFaces(jobId, rank) },
  { stage: "rendering", output: getReframeVideoFileName, run: (jobId, rank) => renderReframe(jobId, rank) },
  // Captions are drawn on the vertical video. When there is nothing to draw (captions are off, or the video has no word times)
  // this step makes no file, and the hook is drawn on the plain vertical video instead.
  { stage: "captioning", output: getCaptionedVideoFileName, run: (jobId, rank) => burnCaptions(jobId, rank) },
  // With "no hook" there is nothing to write (and no AI question is spent on it). If a hook look is picked later, this runs then.
  { stage: "writing", output: getHooksFileName, run: async (jobId, rank) => (await getHookStyleId(jobId, rank)) === HOOK_OFF || writeHooks(jobId, rank) },
  {
    stage: "overlaying",
    output: getFinalVideoFileName,
    // The hook is drawn on the vertical video (with its captions, when it has them), not on the plain clip.
    run: async (jobId, rank) =>
      overlayHook(jobId, rank, {
        sourceFileName: (await jobFileExists(jobId, getCaptionedVideoFileName(rank)))
          ? getCaptionedVideoFileName(rank)
          : getReframeVideoFileName(rank),
        outputFileName: getFinalVideoFileName(rank),
        cover: true, // the hook is only the first frame: the cover page
      }),
  },
];

export const FINAL_SHORT_STAGES = STEPS.map((step) => step.stage); // in the order they are done

// Step 1: mark the clip as "running" so the page shows progress at once. False when it already is.
// `choice` (optional) switches to another written hook, `captionStyle` (optional) to another caption look (or "off") and
// `hookStyle` (optional) to another look of the hook line, so only the captions and the hook have to be drawn again.
export async function beginFinalShort(jobId, rank, choice, captionStyle, hookStyle, hookPosition, captionPosition) {
  const { state } = await readStatus(jobId, finalStatusFileName(rank));
  if (state === "running") return false;

  if (choice !== undefined) await chooseHook(jobId, rank, choice);
  if (captionStyle !== undefined) await chooseCaptionStyle(jobId, rank, captionStyle);
  if (hookStyle !== undefined) await chooseHookStyle(jobId, rank, hookStyle);
  if (hookPosition !== undefined) await chooseHookPosition(jobId, rank, hookPosition);
  if (captionPosition !== undefined) await chooseCaptionPosition(jobId, rank, captionPosition);
  await writeStatus(jobId, { state: "running", stage: STEPS[0].stage }, finalStatusFileName(rank));
  return true;
}

// Step 2: run the steps. A step whose file already exists is skipped, so "Try again" continues where it stopped.
export async function runFinalShort(jobId, rank, steps = STEPS) {
  let stage = steps[0].stage;

  try {
    for (const step of steps) {
      if (await jobFileExists(jobId, step.output(rank))) continue;

      stage = step.stage;
      await writeStatus(jobId, { state: "running", stage }, finalStatusFileName(rank));
      await step.run(jobId, rank);
    }
    await writeStatus(jobId, { state: "done" }, finalStatusFileName(rank));
  } catch (error) {
    console.error(`Final short of clip ${rank} failed during "${stage}":`, error);
    await writeStatus(jobId, { state: "failed", stage, error: error.message }, finalStatusFileName(rank));
  }
}

// What the page needs: the status, the hooks that were written, which one is drawn, whether the final video exists,
// the caption look in use ("off" or a style id), the look of the hook line, and whether this video has the word times that captions need.
export async function describeFinalShort(jobId, rank) {
  const status = await readStatus(jobId, finalStatusFileName(rank));
  const written = await readJobJsonIfExists(jobId, getHooksFileName(rank));
  const ready = status.state === "done" && (await jobFileExists(jobId, getFinalVideoFileName(rank)));
  const transcript = await readJobJsonIfExists(jobId, "transcript.json");
  const cuts = await readJobJsonIfExists(jobId, getCutsFileName(rank));
  return {
    status,
    hooks: written?.hooks ?? [],
    chosen: written?.chosen ?? 0,
    ready,
    // how long the short is: what was kept of the clip after its pauses were cut (undefined before it is cut)
    seconds: cuts?.keep?.reduce((sum, { start, end }) => sum + end - start, 0),
    // changes whenever the video is made again (new words, place, look), so pages never show a copy of the old one
    version: ready ? Math.round((await stat(path.join(getJobFolder(jobId), getFinalVideoFileName(rank)))).mtimeMs) : 0,
    cover: ready && (await jobFileExists(jobId, getCoverFileName(rank))),
    captionStyle: await getCaptionStyleId(jobId, rank),
    hookStyle: await getHookStyleId(jobId, rank),
    hookPosition: await getHookPosition(jobId, rank),
    captionPosition: await getCaptionPosition(jobId, rank),
    captionsPossible: Boolean(transcript?.words?.length),
  };
}
