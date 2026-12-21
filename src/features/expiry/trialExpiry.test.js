import assert from "node:assert/strict";
import { access, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { getJobFolder, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { withTempJob } from "../viral-clip-detection/withTempJob.js";
import { TRIAL_HOURS, expireIfDue, expiryTimeFor, isDue, isExpired } from "./trialExpiry.js";

const exists = (jobId, name) => access(path.join(getJobFolder(jobId), name)).then(() => true, () => false);
const DAY = 24 * 3600 * 1000;

test("a video added now expires 24 hours later", () => {
  assert.equal(TRIAL_HOURS, 24);
  assert.equal(expiryTimeFor("2026-12-21T10:00:00.000Z"), "2026-12-22T10:00:00.000Z");
});

test("a video is due only after its time, and a video with no expiry time never is", () => {
  const job = { expiresAt: "2026-12-22T10:00:00.000Z" };
  assert.equal(isDue(job, new Date("2026-12-22T09:59:59Z")), false);
  assert.equal(isDue(job, new Date("2026-12-22T10:00:00Z")), true);
  assert.equal(isDue({ uploadedAt: "2020-01-01T00:00:00Z" }, new Date()), false); // added before expiry existed
});

test("an expired video loses its files but keeps its card", async () => {
  await withTempJob(async (jobId) => {
    const uploadedAt = new Date(Date.now() - 2 * DAY).toISOString();
    await writeJobJson(jobId, "job.json", { jobId, uploadedAt, expiresAt: expiryTimeFor(uploadedAt) });
    for (const name of ["video.mp4", "final-1.mp4", "clips.json", "poster.jpg"]) await writeFile(path.join(getJobFolder(jobId), name), "x");

    assert.equal(await expireIfDue(jobId), true);
    assert.equal(await isExpired(jobId), true);
    assert.equal(await exists(jobId, "video.mp4"), false);
    assert.equal(await exists(jobId, "final-1.mp4"), false);
    assert.equal(await exists(jobId, "clips.json"), false);
    assert.equal(await exists(jobId, "job.json"), true);
    assert.equal(await exists(jobId, "poster.jpg"), true);
  });
});

test("a video that is not due, or has no expiry time, keeps everything", async () => {
  await withTempJob(async (jobId) => {
    await writeJobJson(jobId, "job.json", { jobId, uploadedAt: new Date().toISOString(), expiresAt: expiryTimeFor(new Date().toISOString()) });
    await writeFile(path.join(getJobFolder(jobId), "video.mp4"), "x");
    assert.equal(await expireIfDue(jobId), false);
    assert.equal(await exists(jobId, "video.mp4"), true);
  });
  await withTempJob(async (jobId) => {
    await writeJobJson(jobId, "job.json", { jobId, uploadedAt: "2020-01-01T00:00:00.000Z" }); // an old project: no expiresAt
    await writeFile(path.join(getJobFolder(jobId), "video.mp4"), "x");
    assert.equal(await expireIfDue(jobId), false);
    assert.equal(await exists(jobId, "video.mp4"), true);
  });
});

test("a video that is still being worked on is not deleted under it", async () => {
  await withTempJob(async (jobId) => {
    await writeJobJson(jobId, "job.json", { jobId, uploadedAt: "2020-01-01T00:00:00.000Z", expiresAt: "2020-01-02T00:00:00.000Z" });
    await writeJobJson(jobId, "status.json", { state: "running", stage: "rating", pid: process.pid });
    await writeFile(path.join(getJobFolder(jobId), "video.mp4"), "x");
    assert.equal(await expireIfDue(jobId), false);
    assert.equal(await exists(jobId, "video.mp4"), true);
  });
});
