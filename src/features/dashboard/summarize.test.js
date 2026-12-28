// Automatic tests for the dashboard's calculations. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { addedLabel, bestFirst, jobProgress, timeLeft, videoState } from "./summarize.js";

test("a video is new, processing, ready or failed", () => {
  assert.equal(videoState({ state: "idle" }, { state: "idle" }), "new");
  assert.equal(videoState({ state: "running", stage: "finding" }, { state: "idle" }), "processing");
  assert.equal(videoState({ state: "done" }, { state: "running", done: 1, total: 4 }), "processing"); // the shorts are still being made
  assert.equal(videoState({ state: "done" }, { state: "done" }), "ready");
  assert.equal(videoState({ state: "failed" }, { state: "idle" }), "failed");
});

test("progress moves only with what the server has finished", () => {
  assert.deepEqual(jobProgress({ state: "running", stage: "extracting" }, {}), { percent: 0 });
  assert.deepEqual(jobProgress({ state: "running", stage: "transcribing", detail: { done: 1, total: 2 } }, {}), { percent: 15 });
  assert.deepEqual(jobProgress({ state: "running", stage: "finding" }, {}), { percent: 30 });
  assert.deepEqual(jobProgress({ state: "done" }, { done: 0, total: 0 }), { percent: 72, label: "Cutting the shorts" });
  assert.deepEqual(jobProgress({ state: "done" }, { done: 5, total: 10 }), { percent: 86, label: "Cutting the shorts" });
});

test("the added date says today, yesterday or the day", () => {
  const now = new Date(2026, 11, 18, 15, 0);
  assert.equal(addedLabel(new Date(2026, 11, 18, 9, 0).toISOString(), now), "today");
  assert.equal(addedLabel(new Date(2026, 11, 17, 23, 0).toISOString(), now), "yesterday");
  assert.equal(addedLabel(new Date(2026, 11, 12, 9, 0).toISOString(), now), "12 Dec");
  assert.equal(addedLabel("not a date", now), "");
});

test("the best scores come first, and a clip without a score is kept at the end", () => {
  const clips = [{ rank: 1, viral: { score: 50 } }, { rank: 2 }, { rank: 3, viral: { score: 90 } }, { rank: 4, viral: { score: 70 } }];
  assert.deepEqual(bestFirst(clips).map((clip) => clip.rank), [3, 4, 1, 2]);
});

test("the time left before a video is deleted is rounded down", () => {
  const now = new Date("2026-12-22T07:00:00Z");
  const inMinutes = (minutes) => new Date(now.getTime() + minutes * 60000).toISOString();
  assert.equal(timeLeft(inMinutes(24 * 60), now), "24 hours");
  assert.equal(timeLeft(inMinutes(190), now), "3 hours");
  assert.equal(timeLeft(inMinutes(119), now), "1 hour");
  assert.equal(timeLeft(inMinutes(40), now), "40 minutes");
  assert.equal(timeLeft(inMinutes(1), now), "about a minute");
  assert.equal(timeLeft(inMinutes(-5), now), null);
  assert.equal(timeLeft(undefined, now), null); // added before videos expired
});
