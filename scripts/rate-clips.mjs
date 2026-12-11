/*
  Runs the full round of Step 6 (scoring the clips) on one uploaded video, so it can be tested on its own.
  The quick round (node scripts/rate-openings.mjs <jobId>) must have run on the job first.
  No AI is used here, so Ollama does not need to be running.

  Usage:  node scripts/rate-clips.mjs <jobId>
  Takes a few seconds. Prints every scored clip, best first.
  All the scores are saved in ratings.json.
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
    onProgress: ({ done, total }) => process.stdout.write(`\rScoring clips: ${done} of ${total}`),
  });

  const bestFirst = [...ratings].sort((a, b) => b.viralScore - a.viralScore || b.hook - a.hook || a.start - b.start);
  console.log("\n");
  for (const { start, end, viralScore, hook } of bestFirst) {
    console.log(`${String(viralScore).padStart(3)}/100  (hook ${hook})  [${formatTime(start)} - ${formatTime(end)}]  ${(end - start).toFixed(0)} s`);
  }

  console.log(`\nClips scored: ${ratings.length} (from ${new Set(ratings.map(({ start }) => start)).size} starts)`);
  console.log(`Took:         ${formatTime((Date.now() - startedAt) / 1000)}`);
} catch (error) {
  console.error(`\nStep 6 (full round) failed: ${error.message}`);
  if (error.cause) console.error(`Details: ${error.cause.message}`);
  process.exit(1);
}
