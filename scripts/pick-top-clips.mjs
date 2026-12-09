/*
  Runs Step 7 (choosing the top clips) on one uploaded video, so the step can be tested on its own.
  Step 6 (node scripts/rate-openings.mjs <jobId>, then node scripts/rate-clips.mjs <jobId>)
  must have run on the job first.

  Usage:  node scripts/pick-top-clips.mjs <jobId>
  Prints the chosen clips, best first. They are saved in clips.json, in the job's folder.
*/
import { pickTopClips } from "../src/features/viral-clip-detection/pickTopClips.js";
import { readJobJson } from "../src/features/viral-clip-detection/jobStorage.js";
import { printClips } from "./printClips.mjs";

const jobId = process.argv[2];
if (!jobId) {
  console.error("Usage: node scripts/pick-top-clips.mjs <jobId>");
  process.exit(1);
}

try {
  const { ratings } = await readJobJson(jobId, "ratings.json");
  const { clips } = await pickTopClips(jobId);

  printClips(clips);
  console.log(`\nRated clips:  ${ratings.length}`);
  console.log(`Top clips:    ${clips.length} (a clip that overlaps a better one is left out)`);
} catch (error) {
  console.error(`Step 7 failed: ${error.message}`);
  process.exit(1);
}
