// Automatic tests for "Create shorts". Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { getCaptionStyleId } from "../captions/captionChoice.js";
import { getHookStyleId } from "../hook-overlay/hookStyleChoice.js";
import { readJobJson, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { withTempJob } from "../viral-clip-detection/withTempJob.js";
import { describeShortsBatch, makeAllShorts } from "./makeAllShorts.js";
import { readShortsSettings, saveShortsSettings } from "./shortsSettings.js";

const clipsOf = (...ranks) => ({ durationSeconds: 300, clips: ranks.map((rank) => ({ rank, start: rank * 30, end: rank * 30 + 25 })) });

test("the looks picked for the video are saved, checked, and become the default of every clip", async () => {
  await withTempJob(async (jobId) => {
    assert.equal(await readShortsSettings(jobId), null);
    assert.equal(await getCaptionStyleId(jobId, 1), "bold-highlight"); // the usual defaults
    assert.equal(await getHookStyleId(jobId, 1), "yellow-pop");

    await saveShortsSettings(jobId, { captionStyle: "karaoke", hookStyle: "loud-comic" });
    assert.deepEqual(await readShortsSettings(jobId), { captionStyle: "karaoke", hookStyle: "loud-comic", hookPosition: "middle", captionPosition: "bottom" });
    assert.equal(await getCaptionStyleId(jobId, 1), "karaoke");
    assert.equal(await getCaptionStyleId(jobId, 4), "karaoke");
    assert.equal(await getHookStyleId(jobId, 2), "loud-comic");

    await saveShortsSettings(jobId, { captionStyle: "off", hookStyle: "soft-shadow" }); // "no captions" is a valid pick
    assert.equal(await getCaptionStyleId(jobId, 1), "off");
  });
});

test("a clip's own pick wins over the video's pick, and unknown looks are refused without changing anything", async () => {
  await withTempJob(async (jobId) => {
    await saveShortsSettings(jobId, { captionStyle: "karaoke", hookStyle: "word-pop" });
    await writeJobJson(jobId, "final-2-captions.json", { style: "clean-minimal" });
    await writeJobJson(jobId, "final-2-hookstyle.json", { style: "orange-pill" });
    assert.equal(await getCaptionStyleId(jobId, 2), "clean-minimal");
    assert.equal(await getHookStyleId(jobId, 2), "red-alert"); // the old id is turned into the nearest new look
    assert.equal(await getCaptionStyleId(jobId, 1), "karaoke"); // the other clips keep the video's pick

    await assert.rejects(saveShortsSettings(jobId, { captionStyle: "neon", hookStyle: "loud-comic" }), /caption style/);
    await assert.rejects(saveShortsSettings(jobId, { captionStyle: "karaoke", hookStyle: "nothing" }), /hook style/);
    assert.deepEqual(await readShortsSettings(jobId), { captionStyle: "karaoke", hookStyle: "loud-comic", hookPosition: "middle", captionPosition: "bottom" });
  });
});

test("a short is made for every clip, one after the other, and the progress counts them", async () => {
  await withTempJob(async (jobId) => {
    await saveShortsSettings(jobId, { captionStyle: "karaoke", hookStyle: "dark-glass" });
    await writeJobJson(jobId, "clips.json", clipsOf(1, 2, 3));
    const order = [];
    const seen = [];
    await makeAllShorts(jobId, {
      makeShort: async (id, rank) => {
        order.push(`start ${rank}`);
        seen.push(await describeShortsBatch(id));
        order.push(`end ${rank}`);
        return "made";
      },
    });
    assert.deepEqual(order, ["start 1", "end 1", "start 2", "end 2", "start 3", "end 3"]); // never two at once
    assert.deepEqual(seen.map(({ done }) => done), [0, 1, 2]);
    assert.deepEqual(seen.map(({ current }) => current), [1, 2, 3]); // the page is told which short is being made
    assert.ok(seen.every(({ state, total }) => state === "running" && total === 3));
    assert.deepEqual(await describeShortsBatch(jobId), { state: "done", done: 3, total: 3, failed: 0 });
  });
});

test("one short that fails does not stop the others, and it is counted", async () => {
  await withTempJob(async (jobId) => {
    await saveShortsSettings(jobId, { captionStyle: "karaoke", hookStyle: "dark-glass" });
    await writeJobJson(jobId, "clips.json", clipsOf(1, 2, 3));
    const made = [];
    await makeAllShorts(jobId, { makeShort: async (_id, rank) => (made.push(rank), rank === 2 ? "failed" : "made") });
    assert.deepEqual(made, [1, 2, 3]);
    assert.deepEqual(await describeShortsBatch(jobId), { state: "done", done: 3, total: 3, failed: 1 });
  });
});

test("an unexpected error stops the batch and says so", async () => {
  await withTempJob(async (jobId) => {
    await saveShortsSettings(jobId, { captionStyle: "karaoke", hookStyle: "dark-glass" });
    await writeJobJson(jobId, "clips.json", clipsOf(1, 2));
    await makeAllShorts(jobId, { makeShort: async () => { throw new Error("disk full"); } });
    const batch = await describeShortsBatch(jobId);
    assert.equal(batch.state, "failed");
    assert.equal(batch.error, "We couldn't save your video. Please try again."); // the page gets a plain sentence, not "disk full"
  });
});

test("a video that was not started with Create shorts is left alone", async () => {
  await withTempJob(async (jobId) => {
    await writeJobJson(jobId, "clips.json", clipsOf(1, 2));
    let called = 0;
    await makeAllShorts(jobId, { makeShort: async () => (called++, "made") });
    assert.equal(called, 0);
    assert.equal((await describeShortsBatch(jobId)).state, "idle");
    await readJobJson(jobId, "clips.json"); // and its clips are untouched
  });
});
