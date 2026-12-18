// Automatic tests for a video's status. Run them with:  node --test
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { readJobJson, writeJobJson } from "./jobStorage.js";
import { readStatus, writeStatus } from "./jobStatus.js";
import { withTempJob } from "./withTempJob.js";

test("a video that was never started is idle", async () => {
  await withTempJob(async (jobId) => {
    assert.deepEqual(await readStatus(jobId), { state: "idle" });
  });
});

test("gives back what was saved, without the process id", async () => {
  await withTempJob(async (jobId) => {
    const status = { state: "running", stage: "rating", detail: { label: "Rating", done: 3, total: 16 } };
    await writeStatus(jobId, status);

    assert.equal((await readJobJson(jobId, "status.json")).pid, process.pid); // saved on disk...
    assert.deepEqual(await readStatus(jobId), status); // ...but not handed to the page
  });
});

test("failed and done are reported as they were saved", async () => {
  await withTempJob(async (jobId) => {
    await writeStatus(jobId, { state: "failed", stage: "transcribing", error: "No speech was found in this video." });
    assert.deepEqual(await readStatus(jobId), {
      state: "failed",
      stage: "transcribing",
      error: "We couldn't hear anyone speaking in this video. Try a video where someone is talking.",
    });

    await writeStatus(jobId, { state: "done" });
    assert.deepEqual(await readStatus(jobId), { state: "done" });
  });
});

test("a running video whose server is gone is reported as failed", async () => {
  await withTempJob(async (jobId) => {
    // The id of a process that has already finished.
    const deadPid = spawnSync(process.execPath, ["-e", ""]).pid;
    await writeJobJson(jobId, "status.json", { state: "running", stage: "transcribing", pid: deadPid });

    assert.deepEqual(await readStatus(jobId), {
      state: "failed",
      stage: "transcribing",
      error: "This was interrupted before it finished. Please try again.",
    });
  });
});
