/*
  Runs Step 2 (extract audio) on one uploaded video, so the step can be tested on its own.

  Usage:  node scripts/extract-audio.mjs <jobId>
  The job ID is shown after uploading, and is the folder name in storage/jobs/.
*/
import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { extractAudio } from "../src/features/viral-clip-detection/extractAudio.js";
import { getJobFolder } from "../src/features/viral-clip-detection/jobStorage.js";

const jobId = process.argv[2];
if (!jobId) {
  console.error("Usage: node scripts/extract-audio.mjs <jobId>");
  process.exit(1);
}

try {
  const startedAt = Date.now();
  const result = await extractAudio(jobId);
  const audioPath = path.join(getJobFolder(jobId), result.audioFileName);
  const audioSeconds = await measureLength(audioPath);

  console.log(`Audio saved:  ${audioPath}`);
  console.log(`Video length: ${formatLength(result.durationSeconds)}`);
  console.log(`Audio length: ${formatLength(audioSeconds)}`);
  console.log(`Took:         ${((Date.now() - startedAt) / 1000).toFixed(1)} s`);
} catch (error) {
  console.error(`Step 2 failed: ${error.message}`);
  if (error.cause) console.error(`Details: ${error.cause.message}`);
  process.exit(1);
}

// Measures the new audio file separately, to compare it with the video's length.
async function measureLength(filePath) {
  const { stdout } = await promisify(execFile)("ffprobe", [
    "-v", "error",
    "-show_entries", "format=duration",
    "-of", "default=noprint_wrappers=1:nokey=1",
    filePath,
  ]);
  return Number(stdout);
}

// 306.1 -> "5:06 (306.1 s)"
function formatLength(totalSeconds) {
  const wholeSeconds = Math.round(totalSeconds);
  const minutes = Math.floor(wholeSeconds / 60);
  const seconds = String(wholeSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds} (${totalSeconds.toFixed(1)} s)`;
}
