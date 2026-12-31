// Automatic tests for showing movie trailers whole. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { markFilmScenes, stripShare, usualStrip } from "./filmScenes.js";

const sourceHeight = 720;
const FILM = { top: 93, bottom: 93 }; // a wide film's strips
const NONE = { top: 0, bottom: 0 };
const face = { cx: 640, cy: 200, height: 160 };
// Pictures 3 a second, `F` with a film's strips and `.` without.
const samples = (pattern) => [...pattern].map((kind, i) => ({ t: i / 3, bars: kind === "F" ? FILM : NONE, face, faces: [face], closeUp: true }));
const followed = (list) => list.map((sample) => (sample.face ? "." : "F")).join("");
const mark = (list, { usual = 0, changes = [] } = {}) => markFilmScenes(list, { usual, changes, sourceHeight });

test("nobody is followed in a trailer, and it starts and ends where the picture changes", () => {
  const list = samples("...FFF..");
  const changes = [{ t: 0.8, score: 9 }, { t: 0.9, score: 5 }, { t: 1.9, score: 30 }];
  assert.deepEqual(mark(list, { changes }), [0.8, 1.9]);
  assert.equal(followed(list), "...FFF..");
  assert.deepEqual(list[3], { t: 1, bars: FILM, face: null, faces: [], closeUp: false });
});

test("with a slow fade, a trailer starts and ends with the pictures that show it", () => {
  assert.deepEqual(mark(samples("...FFF..")), [1, 2]);
});

test("a clip that starts or ends inside a trailer has no edge there", () => {
  assert.deepEqual(mark(samples("FFF...")), [1]);
  assert.deepEqual(mark(samples("...FFF")), [1]);
  assert.deepEqual(mark(samples("FFFF")), []);
});

test("one or two dark pictures are not a trailer", () => {
  const list = samples("..F..FF..");
  assert.deepEqual(mark(list), []);
  assert.equal(followed(list), ".........");
});

test("strips the video always has are not a trailer", () => {
  const list = samples("FFFFFF");
  assert.deepEqual(mark(list, { usual: 93 / 720 }), []);
  assert.equal(followed(list), "......");
});

test("a dark desk or a dark sky alone is not a strip", () => {
  assert.equal(stripShare({ top: 0, bottom: 200 }, sourceHeight), 0);
  assert.equal(stripShare({ top: 150, bottom: 72 }, sourceHeight), 0.1);
});

test("the video's usual strips are what it has nearly all the time, not what a short stretch has", () => {
  assert.equal(usualStrip([0, 0, 0, 0, 0, 0, 0, 0.13, 0.13, 0.13]), 0);
  assert.equal(usualStrip([0, 0.13, 0.13, 0.13, 0.13, 0.13, 0.13, 0.13, 0.13, 0.13]), 0.13);
  assert.equal(usualStrip([]), 0);
});
