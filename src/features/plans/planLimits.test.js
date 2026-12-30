// Automatic tests for what one video gets. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { withTempJob } from "../viral-clip-detection/withTempJob.js";
import { DEFAULT_LIMITS, getJobLimits } from "./planLimits.js";

test("a video with nothing written gets the usual limits", async () => {
  await withTempJob(async (jobId) => {
    assert.deepEqual(await getJobLimits(jobId), DEFAULT_LIMITS);
    await writeJobJson(jobId, "job.json", { jobId });
    assert.deepEqual(await getJobLimits(jobId), { maxShortsPerVideo: 10, watermark: false });
  });
});

test("a video's own limits are read from its job.json", async () => {
  await withTempJob(async (jobId) => {
    await writeJobJson(jobId, "job.json", { jobId, plan: "free", limits: { maxShortsPerVideo: 5, watermark: true } });
    assert.deepEqual(await getJobLimits(jobId), { maxShortsPerVideo: 5, watermark: true });
  });
});
