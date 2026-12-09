/*
  Runs AI Reframe's steps on one clip of a finished video, so they can be tested on their own.

  Usage:  node scripts/reframe-clip.mjs <jobId> <rank>
  Cuts the clip (if not cut yet), finds the speaker, plans the camera and renders reframe-<rank>.mp4.
*/
import { access } from "node:fs/promises";
import path from "node:path";
import { cutClip, getClipFileName } from "../src/features/hook-overlay/cutClip.js";
import { getJobFolder } from "../src/features/viral-clip-detection/jobStorage.js";
import { detectFaces } from "../src/features/reframe/detectFaces.js";
import { renderReframe } from "../src/features/reframe/renderReframe.js";

const jobId = process.argv[2];
const rank = Number(process.argv[3]);
if (!jobId || !Number.isInteger(rank)) {
  console.error("Usage: node scripts/reframe-clip.mjs <jobId> <rank>");
  process.exit(1);
}

async function timed(label, work) {
  const startedAt = Date.now();
  const result = await work();
  console.log(`${label}: ${((Date.now() - startedAt) / 1000).toFixed(1)} s`);
  return result;
}

try {
  const exists = await access(path.join(getJobFolder(jobId), getClipFileName(rank))).then(() => true, () => false);
  if (!exists) await timed("Cut the clip", () => cutClip(jobId, rank));

  const plan = await timed("Find the speaker", () => detectFaces(jobId, rank));
  console.log(`  mode: ${plan.mode}, face found in ${Math.round(plan.facesFoundShare * 100)}% of ${plan.picturesChecked} pictures`);
  console.log(`  video ${plan.sourceWidth}x${plan.sourceHeight}, window ${plan.crop.width}x${plan.crop.height}, ${plan.keyframes.length} camera positions`);
  const xs = plan.keyframes.map((point) => point.x);
  console.log(`  window left edge moves between ${Math.min(...xs)} and ${Math.max(...xs)}`);

  const video = await timed("Render the vertical video", () => renderReframe(jobId, rank));
  console.log(`Saved ${path.join(getJobFolder(jobId), video.videoFileName)} (${(video.sizeBytes / 1024 / 1024).toFixed(2)} MB)`);
} catch (error) {
  console.error(`Failed: ${error.message}`);
  if (error.cause) console.error(`Details: ${error.cause.message}`);
  process.exit(1);
}
