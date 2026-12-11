/*
  Runs Viral Score Analysis on one finished video, so it can be tested on its own.

  Usage:  node scripts/score-clips.mjs <jobId>
  Prints each clip's 0-100 score and every signal behind it, to compare with the video.
*/
import { computeViralScores } from "../src/features/viral-score/computeViralScores.js";

const jobId = process.argv[2];
if (!jobId) {
  console.error("Usage: node scripts/score-clips.mjs <jobId>");
  process.exit(1);
}

try {
  const startedAt = Date.now();
  const { clips } = await computeViralScores(jobId);
  for (const clip of clips) {
    const { score: aiPart, ...aiAnswers } = clip.ai; // older videos also have standalone, value and ending
    const answers = Object.entries(aiAnswers).map(([name, answer]) => `${name} ${answer}`).join(", ");
    console.log(`\nClip ${clip.rank}: ${clip.score}/100 (${clip.label})   AI part ${aiPart}  [${answers}]`);
    for (const item of clip.signals) {
      console.log(
        `   ${String(item.score).padStart(3)}  ${item.label.padEnd(32)} ${item.detail}${item.note ? `\n        -> ${item.note}` : ""}`,
      );
    }
  }
  console.log(`\nTook: ${((Date.now() - startedAt) / 1000).toFixed(1)} s`);
} catch (error) {
  console.error(`Failed: ${error.message}`);
  if (error.cause) console.error(`Details: ${error.cause.message}`);
  process.exit(1);
}
