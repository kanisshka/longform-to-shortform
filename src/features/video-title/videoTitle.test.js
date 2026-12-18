// Automatic tests for the short video title. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { friendlyVideoTitle } from "./videoTitle.js";

test("file names become readable titles", () => {
  assert.equal(friendlyVideoTitle("My_Trip-to-Bali_FINAL_v3 [dQw4w9WgXcQ].mp4"), "My Trip to Bali FINAL v3");
  assert.equal(friendlyVideoTitle("podcast episode 12.mov"), "Podcast episode 12");
  assert.equal(friendlyVideoTitle("how-to-start-a-business.mp4"), "How to start a business");
});

test("tags, ids and the extra part after a bar or dash are dropped", () => {
  assert.equal(friendlyVideoTitle("How I Built a $1M Business in 2 Years | Full Story (Official Video).mp4"), "How I Built a $1M Business in 2 Years");
  assert.equal(friendlyVideoTitle("Morning routine #shorts"), "Morning routine");
});

test("a long title is cut at a word and ends with …", () => {
  const title = friendlyVideoTitle("The complete beginner guide to investing your first thousand dollars safely");
  assert.ok(title.length <= 41 && title.endsWith("…"), title);
  assert.doesNotMatch(title, /\s…$/);
  assert.ok(!title.slice(0, -1).endsWith(" "));
});

test("a name that says nothing becomes 'Your video'", () => {
  for (const name of ["IMG_20241203_142233.mp4", "VID_0023.mov", "20241203_142233.mp4", "", undefined, "Screen Recording 2024-12-03.mov"]) {
    assert.equal(friendlyVideoTitle(name), "Your video", String(name));
  }
});
