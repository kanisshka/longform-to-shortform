// Automatic tests for the download progress percentage. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { makeProgressTracker } from "./downloadProgress.js";

// What yt-dlp lists for a video that comes as a picture download plus a sound download.
const TWO_PARTS = { requested_formats: [{ filesize: 900 }, { filesize: 100 }] };

test("lines that are not progress lines are ignored", () => {
  const update = makeProgressTracker(TWO_PARTS);
  assert.equal(update("[youtube] Extracting URL"), null);
  assert.equal(update(""), null);
  assert.equal(update("PROGRESS NA NA NA"), null);
});

test("picture then sound: one bar from 0 to 99, never going back", () => {
  const update = makeProgressTracker(TWO_PARTS);
  assert.equal(update("PROGRESS 0 900 NA"), 0);
  assert.equal(update("PROGRESS 450 900 NA"), 45);
  assert.equal(update("PROGRESS 900 900 NA"), 90);
  assert.equal(update("PROGRESS 0 100 NA"), 90); // the sound starts again from 0: the bar waits instead of jumping back
  assert.equal(update("PROGRESS 50 100 NA"), 95);
  assert.equal(update("PROGRESS 100 100 NA"), 99); // 100 is only shown when the file is really done
});

test("when the sizes are not known up front, the estimate in the line is used and each part counts the same", () => {
  const update = makeProgressTracker({ requested_formats: [{}, {}] });
  assert.equal(update("PROGRESS 50 NA 100"), 25);
  assert.equal(update("PROGRESS 100 NA 100"), 50);
  assert.equal(update("PROGRESS 0 NA 40"), 50);
  assert.equal(update("PROGRESS 40 NA 40"), 99);
  assert.equal(makeProgressTracker({})("PROGRESS 5 NA NA"), null); // no total at all: nothing to show
});

test("a video that is one single file works too", () => {
  const update = makeProgressTracker({ filesize_approx: 1000 });
  assert.equal(update("PROGRESS 250 1000 NA"), 25);
  assert.equal(update("PROGRESS 1000 1000 NA"), 99);
});
