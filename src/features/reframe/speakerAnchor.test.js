// Automatic tests for finding where the real speaker sits in a video. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { findAnchors, isAtAnchor } from "./speakerAnchor.js";

const W = 1920;
const speaker = (i) => ({ cx: 1630 + (i % 5), cy: 445 + (i % 3), height: 94 }); // a small box on the right, always there
const photo = (i) => ({ cx: 300 + i * 37, cy: 340 + (i % 4) * 20, height: 150 }); // a bigger face that is somewhere else on every slide

test("the face that keeps coming back in one place is the speaker, even when slide photos have bigger faces", () => {
  const pictures = Array.from({ length: 40 }, (_, i) => [photo(i), speaker(i)]);
  const anchor = findAnchors(pictures, W);
  assert.ok(Math.abs(anchor[0].cx - 1632) < 10, `cx was ${anchor[0].cx}`);
  assert.equal(isAtAnchor(speaker(3), anchor, W), true);
  assert.equal(isAtAnchor(photo(3), anchor, W), false);
});

test("pictures with only a slide photo have no face at the speaker's place", () => {
  const pictures = [...Array.from({ length: 30 }, (_, i) => [speaker(i)]), ...Array.from({ length: 10 }, (_, i) => [photo(i)])];
  const anchor = findAnchors(pictures, W);
  assert.equal(isAtAnchor(photo(1), anchor, W), false);
});

test("a speaker who walks around has no fixed place, so there is no anchor (the old rule is used)", () => {
  const pictures = Array.from({ length: 40 }, (_, i) => [{ cx: 200 + i * 40, cy: 500, height: 120 }]);
  assert.equal(findAnchors(pictures, W), null);
});

test("no faces at all, or too few pictures with a face, gives no anchor", () => {
  assert.equal(findAnchors([], W), null);
  assert.equal(findAnchors(Array.from({ length: 20 }, () => []), W), null);
  const rare = [...Array.from({ length: 3 }, (_, i) => [speaker(i)]), ...Array.from({ length: 17 }, () => [])];
  assert.equal(findAnchors(rare, W), null);
});

test("a face of a very different size at the same place is not the speaker", () => {
  const anchor = findAnchors(Array.from({ length: 20 }, (_, i) => [speaker(i)]), W);
  assert.equal(isAtAnchor({ cx: 1632, cy: 445, height: 400 }, anchor, W), false);
});

test("a talk filmed in two layouts has two speaker places, and a slide photo matches neither", () => {
  const stageCamera = (i) => ({ cx: 320 + (i % 4), cy: 345, height: 90 });
  const pictures = [
    ...Array.from({ length: 20 }, (_, i) => [photo(i), speaker(i)]),
    ...Array.from({ length: 16 }, (_, i) => [stageCamera(i)]),
    ...Array.from({ length: 4 }, (_, i) => [photo(i + 50)]),
  ];
  const anchors = findAnchors(pictures, W);
  assert.equal(anchors.length, 2);
  assert.equal(isAtAnchor(speaker(1), anchors, W), true);
  assert.equal(isAtAnchor(stageCamera(2), anchors, W), true);
  assert.equal(isAtAnchor(photo(9), anchors, W), false); // a photo on a slide, far from both places
});
