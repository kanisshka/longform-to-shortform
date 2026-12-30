import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { getJobFolder, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { withTempJob } from "../viral-clip-detection/withTempJob.js";
import { readVideoRecord, recordVideo, writeVideoRecord } from "./record.js";

const CLIPS = {
  durationSeconds: 300,
  clips: [
    { rank: 1, title: "First", reason: "A clear answer", start: 10, end: 40 },
    { rank: 2, title: "Second", start: 100, end: 130 },
  ],
};

// A video with two shorts: the first is made and has its heart on, the second failed.
async function finishedVideo(jobId) {
  const write = (name, data) => writeJobJson(jobId, name, data);
  await write("job.json", { originalFileName: "talk.mp4", uploadedAt: "2026-01-01T00:00:00.000Z" });
  await write("status.json", { state: "done" });
  await write("shorts-settings.json", { captionStyle: "off", hookStyle: "off" });
  await write("shorts-batch-status.json", { state: "done", detail: { done: 2, total: 2, failed: 1 } });
  await write("clips.json", CLIPS);
  await write("viral-score.json", { clips: [{ rank: 1, score: 81, signals: [] }] });
  await write("final-1-status.json", { state: "done" });
  await writeFile(path.join(getJobFolder(jobId), "final-1.mp4"), "video");
  await write("clip-1-cuts.json", { keep: [{ start: 10, end: 20 }, { start: 25, end: 40 }] });
  await write("hook-1.json", { hooks: ["One", "Two"], chosen: 1 });
  await write("captions-edit-1.json", { texts: ["Hello"] });
  await write("favorite-1.json", { addedAt: "2026-01-02T00:00:00.000Z" });
  await write("final-2-status.json", { state: "failed", stage: "rendering", error: "boom" });
}

// Stands in for Supabase: remembers what it was asked to write.
function fakeDb({ owner = "me" } = {}) {
  const written = { videos: [], shorts: [] };
  return {
    written,
    from: (table) => ({
      update: (values) => ({ eq: () => ({ select: async () => (written[table].push(values), { data: owner ? [{ owner_id: owner }] : [], error: null }) }) }),
      upsert: async (rows) => (written[table].push(...rows), { error: null }),
    }),
  };
}

test("a finished video is written with its shorts, their hearts, hooks and real lengths", async () => {
  await withTempJob(async (jobId) => {
    await finishedVideo(jobId);
    const db = fakeDb();
    const settled = [];
    const settle = async (id, record) => settled.push([id, record.video.state, record.shorts.map((short) => short.state)]);
    await writeVideoRecord(jobId, db, async () => {}, settle); // sending the files is tested in files.test.js
    assert.deepEqual(settled, [[jobId, "ready", ["ready", "failed"]]], "the held minutes are settled from the same picture");

    assert.deepEqual(db.written.videos, [
      { state: "ready", error_message: null, duration_seconds: 300, looks: { captionStyle: "off", hookStyle: "off", hookPosition: "middle", captionPosition: "bottom" } },
    ]);
    const [first, second] = db.written.shorts;
    assert.equal(first.video_id, jobId);
    assert.equal(first.owner_id, "me");
    assert.deepEqual([first.title, first.score, first.state, first.length_seconds, first.chosen_hook], ["First", 81, "ready", 25, 1]);
    assert.deepEqual([first.hooks, first.caption_words, first.favorited_at], [["One", "Two"], ["Hello"], "2026-01-02T00:00:00.000Z"]);
    assert.ok(Date.parse(first.made_at));
    assert.deepEqual([second.state, second.score, second.favorited_at, second.made_at], ["failed", null, null, null]);
    assert.ok(second.error_message && !second.error_message.includes("boom"), "the page's plain sentence, not the technical one");
    assert.deepEqual(Object.keys(second), Object.keys(first), "every row has the same columns");
  });
});

test("a video that was only added has no shorts yet, and an expired one only says so", async () => {
  await withTempJob(async (jobId) => {
    await writeJobJson(jobId, "job.json", { originalFileName: "talk.mp4" });
    const added = await readVideoRecord(jobId);
    assert.equal(added.video.state, "added");
    assert.deepEqual(added.shorts, []);

    await writeJobJson(jobId, "expired.json", { expiredAt: "2026-01-02T00:00:00.000Z" });
    assert.deepEqual(await readVideoRecord(jobId), { video: { state: "expired" }, shorts: [] });
  });
  assert.equal(await readVideoRecord("00000000-0000-4000-8000-000000000000"), null);
});

test("a video nobody owns gets no shorts written", async () => {
  await withTempJob(async (jobId) => {
    await finishedVideo(jobId);
    const db = fakeDb({ owner: null });
    await writeVideoRecord(jobId, db, async () => assert.fail("nothing to send"), async () => assert.fail("nothing to settle"));
    assert.deepEqual(db.written.shorts, []);
  });
});

test("writes of one video are made one after another, and a failure does not reach the caller", async (t) => {
  t.mock.method(console, "error", () => {});
  const order = [];
  const slow = async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
    order.push("first");
    throw new Error("offline");
  };
  await Promise.all([recordVideo("same", slow), recordVideo("same", async () => order.push("second"))]);
  assert.deepEqual(order, ["first", "second"]);
});
