import { extractAudio } from "./extractAudio.js";
import { findCandidates } from "./findCandidates.js";
import { groupIntoThoughts } from "./groupIntoThoughts.js";
import { readStatus, writeStatus } from "./jobStatus.js";
import { jobFileExists } from "./jobStorage.js";
import { pickTopClips } from "./pickTopClips.js";
import { rateClips } from "./rateClips.js";
import { rateOpenings } from "./rateOpenings.js";
import { STAGES } from "./stages.js";
import { transcribeAudio } from "./transcribeAudio.js";
import { computeViralScores } from "../viral-score/computeViralScores.js";

/*
  All the steps of clip detection, in order. Each step reads the file the step before it
  saved and saves its own file (its `output`).

  `stage` is the name the progress screen shows. Several steps can share one stage.
  `progressLabel` is the text shown while a step reports progress ("... 12 of 64").
*/
const STEPS = [
  { stage: "extracting", output: "audio.json", run: extractAudio },
  { stage: "transcribing", output: "transcript.json", run: transcribeAudio },
  { stage: "finding", output: "thoughts.json", run: groupIntoThoughts },
  { stage: "finding", output: "candidates.json", run: findCandidates },
  { stage: "rating", output: "openings.json", run: rateOpenings, progressLabel: "Checking how each moment starts" },
  { stage: "rating", output: "ratings.json", run: rateClips, progressLabel: "Checking the strongest moments" },
  { stage: "rating", output: "clips.json", run: pickTopClips, progressLabel: "Writing titles for your shorts" },
  // Viral Score Analysis (its own feature, see features/viral-score): needs no AI, so it takes a second.
  { stage: "analyzing", output: "viral-score.json", run: computeViralScores },
];

/*
  Step 8, part 1: mark a video as running, so the page shows progress straight away.
  Returns false when it is already running, so the same video is never processed twice at once.
*/
export async function beginClipDetection(jobId) {
  const { state } = await readStatus(jobId);
  if (state === "running") return false;

  await writeStatus(jobId, { state: "running", stage: STAGES[0].key });
  return true;
}

/*
  Step 8, part 2: run every step, saving the progress in status.json as we go.
  It takes minutes, so the server starts it in the background (see the route).

  - A step is skipped when its output file already exists. That is what makes "Try again"
    fast: after a failure, the work that was already done (like the slow transcription)
    is not repeated.
  - When a step fails, the run stops and status.json says which stage failed and why.
    The steps' own error messages are written in plain English, so the page shows them as they are.
*/
export async function runClipDetection(jobId, steps = STEPS) {
  let stage = steps[0].stage;

  try {
    for (const step of steps) {
      if (await jobFileExists(jobId, step.output)) continue;

      stage = step.stage;
      const status = { state: "running", stage };
      await writeStatus(jobId, step.progressLabel ? { ...status, detail: { label: step.progressLabel } } : status);

      await step.run(jobId, {
        onProgress: ({ done, total }) =>
          writeStatus(jobId, { ...status, detail: { label: step.progressLabel, done, total } }),
      });
    }

    await writeStatus(jobId, { state: "done" });
  } catch (error) {
    console.error(`Clip detection failed during "${stage}":`, error);
    await writeStatus(jobId, { state: "failed", stage, error: error.message });
  }
}
