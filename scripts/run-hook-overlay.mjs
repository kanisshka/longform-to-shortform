/*
  Makes the hook video for one clip of a finished video, the same way the page does, so it can be tested on its own.

  Usage:  node scripts/run-hook-overlay.mjs <jobId> <rank> [hookNumber]
  hookNumber (1, 2 or 3) draws that written hook instead of the first one.
  GROQ_API_KEY must be set in the file .env.local (the AI writes the hooks).
*/
import "./loadEnv.mjs";
import { beginHookOverlay, describeHook, runHookOverlay } from "../src/features/hook-overlay/runHookOverlay.js";

const jobId = process.argv[2];
const rank = Number(process.argv[3]);
const choice = process.argv[4] ? Number(process.argv[4]) - 1 : undefined;
if (!jobId || !Number.isInteger(rank)) {
  console.error("Usage: node scripts/run-hook-overlay.mjs <jobId> <rank> [hookNumber]");
  process.exit(1);
}

const startedAt = Date.now();
await beginHookOverlay(jobId, rank, choice);
await runHookOverlay(jobId, rank);
const { status, hooks, chosen, ready } = await describeHook(jobId, rank);

console.log(`Status: ${status.state}${status.error ? ` (${status.stage}: ${status.error})` : ""}`);
hooks.forEach((hook, index) => console.log(`${index === chosen ? "*" : " "} ${index + 1}. ${hook}`));
console.log(`Hook video ready: ${ready}`);
console.log(`Took: ${((Date.now() - startedAt) / 1000).toFixed(1)} s`);
process.exitCode = status.state === "done" ? 0 : 1; // not process.exit(): on Windows that can end with an "Assertion failed" crash after a Groq call
