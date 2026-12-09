/*
  Runs Step 5 (possible clips) on one uploaded video, so the step can be tested on its own.
  Step 4 (node scripts/group-thoughts.mjs <jobId>) must have run on the job first.

  Usage:  node scripts/find-candidates.mjs <jobId>
  Prints a sample of the clips, spread across the video, to check how each one
  starts and ends. All of them are saved in candidates.json, in the job's folder.
*/
import path from "node:path";
import { findCandidates } from "../src/features/viral-clip-detection/findCandidates.js";
import { getJobFolder } from "../src/features/viral-clip-detection/jobStorage.js";
import { formatTime } from "./formatTime.mjs";
import { beginningOf, endingOf } from "./preview.mjs";

const SAMPLE_SIZE = 10;

const jobId = process.argv[2];
if (!jobId) {
  console.error("Usage: node scripts/find-candidates.mjs <jobId>");
  process.exit(1);
}

try {
  const { candidates } = await findCandidates(jobId);

  // Every few clips, so the sample covers the whole video and not only its beginning.
  const sampleStep = Math.ceil(candidates.length / SAMPLE_SIZE);
  const sample = candidates.filter((_, index) => index % sampleStep === 0);

  for (const { start, end, text } of sample) {
    console.log(`[${formatTime(start)} - ${formatTime(end)}]  ${(end - start).toFixed(1)} s`);
    console.log(`    starts: ${beginningOf(text)}`);
    console.log(`    ends:   ${endingOf(text)}`);
  }

  const lengths = candidates.map(({ start, end }) => end - start);
  console.log(`\nShowing ${sample.length} of ${candidates.length} clips, spread across the video.`);
  console.log(`Saved:           ${path.join(getJobFolder(jobId), "candidates.json")}`);
  console.log(`Possible starts: ${new Set(candidates.map(({ start }) => start)).size}`);
  console.log(`Clips:           ${candidates.length}`);
  console.log(`Shortest clip:   ${Math.min(...lengths).toFixed(1)} s`);
  console.log(`Longest clip:    ${Math.max(...lengths).toFixed(1)} s`);
} catch (error) {
  console.error(`Step 5 failed: ${error.message}`);
  process.exit(1);
}
