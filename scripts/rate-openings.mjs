/*
  Runs the quick round of Step 6 (judging openings) on one uploaded video, so it can be tested on its own.
  Step 5 (node scripts/find-candidates.mjs <jobId>) must have run on the job first, and Ollama must be running.

  Usage:  node scripts/rate-openings.mjs <jobId>
  Takes about 2 seconds per opening, so a couple of minutes for a 5-minute video.
  Prints the best and the weakest openings. All the scores are saved in openings.json.
*/
import { rateOpenings } from "../src/features/viral-clip-detection/rateOpenings.js";
import { formatTime } from "./formatTime.mjs";
import { beginningOf } from "./preview.mjs";

const LIST_SIZE = 8;

const jobId = process.argv[2];
if (!jobId) {
  console.error("Usage: node scripts/rate-openings.mjs <jobId>");
  process.exit(1);
}

try {
  const startedAt = Date.now();
  const { openings } = await rateOpenings(jobId, {
    onProgress: ({ done, total }) => process.stdout.write(`\rJudging openings: ${done} of ${total}`),
  });

  const bestFirst = [...openings].sort((a, b) => b.score - a.score || a.start - b.start);
  console.log("\n\nBest openings:");
  printOpenings(bestFirst.slice(0, LIST_SIZE));
  console.log("\nWeakest openings:");
  printOpenings(bestFirst.slice(-LIST_SIZE));

  const groups = Object.groupBy(openings, ({ score }) => score);
  const counts = Object.entries(groups).map(([score, group]) => `${score}: ${group.length}`);
  console.log(`\nHow many openings got each score:  ${counts.join(",  ")}`);
  console.log(`Openings judged: ${openings.length}`);
  console.log(`Took:            ${formatTime((Date.now() - startedAt) / 1000)}`);
} catch (error) {
  console.error(`\nStep 6 (quick round) failed: ${error.message}`);
  if (error.cause) console.error(`Details: ${error.cause.message}`);
  process.exit(1);
}

function printOpenings(list) {
  for (const { start, opening, score } of list) {
    console.log(`  ${String(score).padStart(2)}  [${formatTime(start)}]  ${beginningOf(opening)}`);
  }
}
