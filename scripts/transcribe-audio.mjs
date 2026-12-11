/*
  Runs Step 3 (transcript) on one uploaded video, so the step can be tested on its own.
  Step 2 (node scripts/extract-audio.mjs <jobId>) must have run on the job first.

  Usage:  node scripts/transcribe-audio.mjs <jobId>
  Prints every piece of speech with its times, to compare with the video.
*/
import { readJobJson } from "../src/features/viral-clip-detection/jobStorage.js";
import { transcribeAudio } from "../src/features/viral-clip-detection/transcribeAudio.js";
import { formatTime } from "./formatTime.mjs";

const jobId = process.argv[2];
if (!jobId) {
  console.error("Usage: node scripts/transcribe-audio.mjs <jobId>");
  process.exit(1);
}

try {
  const { durationSeconds } = await readJobJson(jobId, "audio.json");
  console.log(`Transcribing a ${formatTime(durationSeconds)} video. This takes about 1/20 of the video's length...\n`);

  const startedAt = Date.now();
  const { language, segments } = await transcribeAudio(jobId);
  const tookSeconds = (Date.now() - startedAt) / 1000;

  for (const { start, end, text } of segments) {
    console.log(`[${formatTime(start)} - ${formatTime(end)}]  ${text}`);
  }
  console.log(`\nLanguage: ${language}`);
  console.log(`Segments: ${segments.length}`);
  console.log(`Took:     ${formatTime(tookSeconds)}`);
} catch (error) {
  console.error(`Step 3 failed: ${error.message}`);
  if (error.cause) console.error(`Details: ${error.cause.message}`);
  process.exit(1);
}
