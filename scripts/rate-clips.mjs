/*
  Runs the full round of Step 6 (rating clips) on one uploaded video, so it can be tested on its own.
  The quick round (node scripts/rate-openings.mjs <jobId>) must have run on the job first,
  and Ollama must be running.

  Usage:  node scripts/rate-clips.mjs <jobId>
  Takes about 11 seconds per clip. Prints every rated clip, best first.
  All the ratings are saved in ratings.json.
*/
import { rateClips } from "../src/features/viral-clip-detection/rateClips.js";
import { formatTime } from "./formatTime.mjs";

const jobId = process.argv[2];
if (!jobId) {
  console.error("Usage: node scripts/rate-clips.mjs <jobId>");
  process.exit(1);
}

try {
  const startedAt = Date.now();
  const { ratings } = await rateClips(jobId, {
    onProgress: ({ done, total }) => process.stdout.write(`\rRating clips: ${done} of ${total}`),
  });

  const bestFirst = [...ratings].sort((a, b) => b.score - a.score || a.start - b.start);
  for (const { start, end, score, hook, standalone, value, ending, title, reason } of bestFirst) {
    console.log(`\n\n${score.toFixed(1)}  [${formatTime(start)} - ${formatTime(end)}]  ${(end - start).toFixed(0)} s  "${title}"`);
    console.log(`     hook ${hook}   standalone ${standalone}   value ${value}   ending ${ending}`);
    console.log(`     ${reason}`);
  }

  console.log(`\n\nClips rated: ${ratings.length} (from ${new Set(ratings.map(({ start }) => start)).size} starts)`);
  console.log(`Took:        ${formatTime((Date.now() - startedAt) / 1000)}`);
} catch (error) {
  console.error(`\nStep 6 (full round) failed: ${error.message}`);
  if (error.cause) console.error(`Details: ${error.cause.message}`);
  process.exit(1);
}
