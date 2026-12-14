/*
  Runs the whole of clip detection (Steps 2 to 7) on one uploaded video, the same way the
  server does, and prints the progress as it goes. This tests Step 8 on its own.

  Usage:  node scripts/run-pipeline.mjs <jobId>
  A step whose result file already exists is skipped, so running it again after a
  failure carries on where it stopped. The progress and the result are saved in status.json
  and clips.json, in the job's folder. GROQ_API_KEY must be set in the file .env.local.
*/
import "./loadEnv.mjs";
import { readStatus } from "../src/features/viral-clip-detection/jobStatus.js";
import { readJobJson } from "../src/features/viral-clip-detection/jobStorage.js";
import { beginClipDetection, runClipDetection } from "../src/features/viral-clip-detection/runClipDetection.js";
import { STAGES } from "../src/features/viral-clip-detection/stages.js";
import { formatTime } from "./formatTime.mjs";
import { printClips } from "./printClips.mjs";

const jobId = process.argv[2];
if (!jobId) {
  console.error("Usage: node scripts/run-pipeline.mjs <jobId>");
  process.exit(1);
}

if (!(await beginClipDetection(jobId))) {
  console.error("This video is already being processed.");
  process.exit(1);
}

const startedAt = Date.now();
let lastHeading = "";

// Prints what status.json says, on one line that updates in place. A new line starts for each new stage.
async function showProgress() {
  const { stage, detail } = await readStatus(jobId);
  const stageLabel = STAGES.find(({ key }) => key === stage)?.label ?? "Starting";
  const heading = detail ? `${stageLabel} - ${detail.label}` : stageLabel;
  const counter = detail?.total ? `: ${detail.done} of ${detail.total}` : "";

  if (lastHeading && heading !== lastHeading) process.stdout.write("\n");
  lastHeading = heading;
  process.stdout.write(`\r[${formatTime((Date.now() - startedAt) / 1000)}] ${heading}${counter}   `);
}

const timer = setInterval(showProgress, 1000);
await runClipDetection(jobId);
clearInterval(timer);

const status = await readStatus(jobId);
if (status.state === "failed") {
  const stageLabel = STAGES.find(({ key }) => key === status.stage).label;
  console.error(`\n\n${stageLabel} failed: ${status.error}`);
  process.exitCode = 1; // not process.exit(1): on Windows that can end with an "Assertion failed" crash after a Groq call
} else {
  const { clips } = await readJobJson(jobId, "clips.json");
  console.log(`\n\nDone in ${formatTime((Date.now() - startedAt) / 1000)}. The top clips:\n`);
  printClips(clips);
}
