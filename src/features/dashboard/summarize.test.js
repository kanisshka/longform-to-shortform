// Automatic tests for the dashboard's calculations. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { FINAL_SHORT_STAGES } from "../final-short/runFinalShort.js";
import { RATING_ROUNDS } from "../viral-clip-detection/stages.js";
import { addedLabel, bestFirst, jobProgress, timeLeft, videoState } from "./summarize.js";

test("a video is new, processing, ready or failed", () => {
  assert.equal(videoState({ state: "idle" }, { state: "idle" }), "new");
  assert.equal(videoState({ state: "running", stage: "finding" }, { state: "idle" }), "processing");
  assert.equal(videoState({ state: "done" }, { state: "running", done: 1, total: 4 }), "processing"); // the shorts are still being made
  assert.equal(videoState({ state: "done" }, { state: "done" }), "ready");
  assert.equal(videoState({ state: "failed" }, { state: "idle" }), "failed");
});

test("progress moves only with what the server has finished", () => {
  assert.deepEqual(jobProgress({ state: "running", stage: "extracting" }, {}), { percent: 0, step: 0 });
  assert.deepEqual(jobProgress({ state: "running", stage: "transcribing", detail: { label: "Listening to part 2 of 2", done: 1, total: 2 } }, {}), {
    percent: 15,
    step: 0,
    note: "Listening to part 2 of 2",
  });
  assert.deepEqual(jobProgress({ state: "running", stage: "finding" }, {}), { percent: 30, step: 1 });
  assert.deepEqual(jobProgress({ state: "done" }, { done: 0, total: 0 }), { percent: 72, step: 2 });
});

test("the three rounds of rating follow one another, so the percent never goes back", () => {
  const at = (label, done, total) => jobProgress({ state: "running", stage: "rating", detail: { label, done, total } }, {}).percent;
  const seen = RATING_ROUNDS.flatMap((label) => [at(label), at(label, 1, 2), at(label, 2, 2)]);
  assert.deepEqual(seen, [44, 46, 49, 49, 51, 53, 53, 56, 58]);
});

test("cutting lasts until the last short reaches its captions", () => {
  const making = (done, stage) => jobProgress({ state: "done" }, { done, total: 3 }, { state: "running", stage });
  assert.deepEqual(making(0, "cutting"), { percent: 72, step: 2, note: "Short 1 of 3" });
  assert.deepEqual(making(0, "captioning"), { percent: 76, step: 2, note: "Short 1 of 3" }); // captions of an earlier short
  assert.deepEqual(making(2, "rendering"), { percent: 89, step: 2, note: "Short 3 of 3" });
  assert.deepEqual(making(2, "captioning"), { percent: 90, step: 3 });
  assert.deepEqual(making(2, "overlaying"), { percent: 97, step: 3 });
});

test("the percent only goes up from the first short to the last", () => {
  const seen = [];
  for (let done = 0; done < 8; done++) {
    for (const stage of FINAL_SHORT_STAGES) seen.push(jobProgress({ state: "done" }, { done, total: 8 }, { state: "running", stage }).percent);
    seen.push(jobProgress({ state: "done" }, { done, total: 8 }, { state: "done" }).percent);
  }
  assert.deepEqual(seen, [...seen].sort((a, b) => a - b));
  assert.equal(seen.at(-1), 100);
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
