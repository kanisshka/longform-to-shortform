/*
  Runs Step 7 (choosing the top clips and writing their titles) on one uploaded video, so the step
  can be tested on its own. Step 6 (node scripts/rate-openings.mjs <jobId>, then
  node scripts/rate-clips.mjs <jobId>) must have run on the job first, and GROQ_API_KEY must be set in
  the file .env.local, because the AI writes the titles.

  Usage:  node scripts/pick-top-clips.mjs <jobId>
  Prints the chosen clips, best first. They are saved in clips.json, in the job's folder.
*/
import "./loadEnv.mjs";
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
  const startedAt = Date.now();
  const { clips } = await pickTopClips(jobId, {
    onProgress: ({ done, total }) => process.stdout.write(`\rWriting titles: ${done} of ${total}`),
  });

  console.log("\n");
  printClips(clips);
  console.log(`\nScored clips: ${ratings.length}`);
  console.log(`Top clips:    ${clips.length} (a clip that overlaps a better one is left out)`);
  console.log(`Took:         ${((Date.now() - startedAt) / 1000).toFixed(1)} s`);
} catch (error) {
  console.error(`Step 7 failed: ${error.message}`);
  process.exitCode = 1; // not process.exit(1), see rate-openings.mjs
}
