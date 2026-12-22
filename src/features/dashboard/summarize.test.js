// Automatic tests for the dashboard's calculations. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { addedLabel, deletesInLabel, headerLine, processingPercent, sourceOf, statusText, topClips, videoState } from "./summarize.js";

test("a video is new, processing, ready or failed", () => {
  assert.equal(videoState({ state: "idle" }, { state: "idle" }), "new");
  assert.equal(videoState({ state: "running", stage: "finding" }, { state: "idle" }), "processing");
  assert.equal(videoState({ state: "done" }, { state: "running", done: 1, total: 4 }), "processing"); // the shorts are still being made
  assert.equal(videoState({ state: "done" }, { state: "done" }), "ready");
  assert.equal(videoState({ state: "failed" }, { state: "idle" }), "failed");
});

test("progress runs from the stages (first 60%) to the shorts (last 40%)", () => {
  assert.equal(processingPercent({ state: "running", stage: "extracting" }, {}), 0);
  assert.equal(processingPercent({ state: "running", stage: "rating", detail: { done: 5, total: 10 } }, {}), Math.round(((3 + 0.5) / 5) * 60));
  assert.equal(processingPercent({ state: "done" }, { state: "running", done: 5, total: 10 }), 80);
  assert.equal(processingPercent({ state: "done" }, { state: "done" }), 100);
});

test("the status words are plain", () => {
  assert.equal(statusText("ready", { state: "done" }, {}), "Ready to review");
  assert.equal(statusText("failed", { state: "failed" }, {}), "Could not finish");
  assert.equal(statusText("expired", { state: "expired" }, {}), "Expired");
  assert.match(statusText("processing", { state: "running", stage: "finding" }, {}), /^Finding the best moments · \d+%$/);
  assert.equal(statusText("processing", { state: "done" }, { state: "running", done: 5, total: 16 }), "Making shorts · 5 of 16");
});

test("the added date says today, yesterday or the day", () => {
  const now = new Date(2026, 11, 18, 15, 0);
  assert.equal(addedLabel(new Date(2026, 11, 18, 9, 0).toISOString(), now), "today");
  assert.equal(addedLabel(new Date(2026, 11, 17, 23, 0).toISOString(), now), "yesterday");
  assert.equal(addedLabel(new Date(2026, 11, 12, 9, 0).toISOString(), now), "12 Dec");
  assert.equal(addedLabel("not a date", now), "");
});

test("a video from a link says YouTube, an uploaded file says Upload", () => {
  assert.equal(sourceOf({ sourceUrl: "https://youtu.be/x" }), "YouTube");
  assert.equal(sourceOf({}), "Upload");
});

test("the top clips are the best scores, and clips without a score are left out", () => {
  const clips = [{ rank: 1, viral: { score: 50 } }, { rank: 2 }, { rank: 3, viral: { score: 90 } }, { rank: 4, viral: { score: 70 } }];
  assert.deepEqual(topClips(clips, 2).map((clip) => clip.rank), [3, 4]);
});

test("the header line lists only what there is to say", () => {
  const now = new Date(2026, 11, 18);
  assert.match(headerLine({ now, clipsToReview: 4, processing: 1 }), /18 Dec · 4 clips to review · 1 video processing$/);
  assert.match(headerLine({ now, clipsToReview: 1, processing: 0 }), /1 clip to review$/);
  assert.doesNotMatch(headerLine({ now, clipsToReview: 0, processing: 0 }), /·/);
});

test("the time left before a video is deleted is rounded down", () => {
  const now = new Date("2026-12-22T07:00:00Z");
  const inMinutes = (minutes) => new Date(now.getTime() + minutes * 60000).toISOString();
  assert.equal(deletesInLabel(inMinutes(24 * 60), now), "Deletes in 24 hours");
  assert.equal(deletesInLabel(inMinutes(190), now), "Deletes in 3 hours");
  assert.equal(deletesInLabel(inMinutes(119), now), "Deletes in 1 hour");
  assert.equal(deletesInLabel(inMinutes(40), now), "Deletes in 40 minutes");
  assert.equal(deletesInLabel(inMinutes(1), now), "Deletes in about a minute");
  assert.equal(deletesInLabel(inMinutes(-5), now), null);
  assert.equal(deletesInLabel(undefined, now), null); // added before videos expired
});
