/*
  Runs Hook Overlay Step 1 (cut a clip) on one finished video, so the step can be tested on its own.
  The video must already have clips.json (clip detection finished).

  Usage:  node scripts/cut-clip.mjs <jobId> <rank>
  Saves storage/jobs/<jobId>/clip-<rank>.mp4 and prints its size and length.
*/
import { cutClip } from "../src/features/hook-overlay/cutClip.js";
import { getJobFolder } from "../src/features/viral-clip-detection/jobStorage.js";
import { formatTime } from "./formatTime.mjs";

const jobId = process.argv[2];
const rank = Number(process.argv[3]);
if (!jobId || !Number.isInteger(rank)) {
  console.error("Usage: node scripts/cut-clip.mjs <jobId> <rank>");
  process.exit(1);
}

try {
  const startedAt = Date.now();
  const clip = await cutClip(jobId, rank);
  const tookSeconds = (Date.now() - startedAt) / 1000;

  console.log(`Cut clip ${rank}: ${formatTime(clip.start)} - ${formatTime(clip.end)}`);
  console.log(`File:  ${getJobFolder(jobId)}\\${clip.clipFileName}`);
  console.log(`Size:  ${(clip.sizeBytes / 1024 / 1024).toFixed(2)} MB`);
  console.log(`Took:  ${tookSeconds.toFixed(1)} s`);
} catch (error) {
  console.error(`Step 1 failed: ${error.message}`);
  if (error.cause) console.error(`Details: ${error.cause.message}`);
  process.exit(1);
}
