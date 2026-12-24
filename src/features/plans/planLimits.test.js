// Automatic tests for the plan limits. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { withTempJob } from "../viral-clip-detection/withTempJob.js";
import { getJobPlan, getPlan, PLANS } from "./planLimits.js";

test("the free plan allows 10 shorts a video, and an unknown plan gets the free limits", () => {
  assert.equal(PLANS.free.maxShortsPerVideo, 10);
  for (const name of [undefined, null, "gold", "toString"]) assert.equal(getPlan(name), PLANS.free);
});

test("a video's plan is read from its job.json, and is free when nothing is saved", async () => {
  await withTempJob(async (jobId) => {
    assert.equal(await getJobPlan(jobId), PLANS.free);
    await writeJobJson(jobId, "job.json", { jobId, plan: "free" });
    assert.equal(await getJobPlan(jobId), PLANS.free);
  });
});
