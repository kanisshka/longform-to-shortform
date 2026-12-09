/*
  Runs Step 4 (complete thoughts) on one uploaded video, so the step can be tested on its own.
  Step 3 (node scripts/transcribe-audio.mjs <jobId>) must have run on the job first.

  Usage:  node scripts/group-thoughts.mjs <jobId>
  Prints every thought with its times, to read through.
*/
import { groupIntoThoughts } from "../src/features/viral-clip-detection/groupIntoThoughts.js";
import { readJobJson } from "../src/features/viral-clip-detection/jobStorage.js";
import { formatTime } from "./formatTime.mjs";

const jobId = process.argv[2];
if (!jobId) {
  console.error("Usage: node scripts/group-thoughts.mjs <jobId>");
  process.exit(1);
}

try {
  const { thoughts } = await groupIntoThoughts(jobId);
  const { segments } = await readJobJson(jobId, "transcript.json");
  const longestSeconds = Math.max(...thoughts.map(({ start, end }) => end - start));

  for (const { start, end, text } of thoughts) {
    console.log(`[${formatTime(start)} - ${formatTime(end)}]  ${text}`);
  }
  console.log(`\nWhisper lines:   ${segments.length}`);
  console.log(`Thoughts:        ${thoughts.length}`);
  console.log(`Longest thought: ${longestSeconds.toFixed(1)} s`);
} catch (error) {
  console.error(`Step 4 failed: ${error.message}`);
  process.exit(1);
}
