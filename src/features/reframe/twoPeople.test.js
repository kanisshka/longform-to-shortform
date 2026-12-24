// Automatic tests for two people in one picture: finding them, their boxes and who is on top. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { findBlackBars, findPair, findPairStretches, findTurns, planBoxes, subtractStretches } from "./twoPeople.js";

const WIDTH = 1920;
const HEIGHT = 1080;
const face = (cx, cy = 400, height = 180) => ({ cx, cy, height, width: height * 0.75 });
const left = face(500);
const right = face(1400);
const pair = (faces) => findPair(faces, WIDTH, HEIGHT);

test("two people are a pair, left one first; one, three, a small photo or two heads close together are not", () => {
  assert.deepEqual(pair([right, left]), [left, right]);
  assert.equal(pair([left]), null);
  assert.equal(pair([left, right, face(960)]), null); // three people
  assert.equal(pair([left, face(1400, 400, 60)]), null); // too small to be a person at the table
  assert.equal(pair([face(500, 400, 400), face(1400, 400, 150)]), null); // a photo on the wall behind a close-up
  assert.equal(pair([face(800), face(1050)]), null);
  assert.equal(pair([left, face(1880)]), null); // half outside the picture
});

// Pictures every third of a second; `facesAt(i)` gives the faces of picture i.
const film = (count, facesAt) => Array.from({ length: count }, (_, i) => ({ t: i / 3, faces: facesAt(i) }));
const stretches = (samples, endTime, cuts) => findPairStretches({ samples, cuts, endTime, sourceWidth: WIDTH, sourceHeight: HEIGHT });
const times = (list) => list.map(({ start, end }) => ({ start, end }));

test("the stretch with two people is found, and a face missed for a moment does not break it", () => {
  const samples = film(30, (i) => (i < 12 || i === 20 ? [left] : [left, right]));
  assert.deepEqual(times(stretches(samples, 10)), [{ start: 4, end: 10 }]);
});

test("each camera shot is judged by itself, so the layout changes exactly on the cut", () => {
  const samples = film(30, (i) => (i < 15 ? [left] : [left, right]));
  assert.deepEqual(times(stretches(samples, 10, [4.9])), [{ start: 4.9, end: 10 }]);
});

const pictures = (a, b, count = 9) => Array.from({ length: count }, (_, i) => ({ t: i / 3, pair: [a, b] }));

test("each person gets a box of the same size that leaves the other person out", () => {
  const { left: one, right: two } = planBoxes(pictures(left, right), WIDTH, HEIGHT);
  assert.equal(one.box.width, two.box.width);
  assert.ok(Math.abs(one.box.width / one.box.height - 720 / 640) < 0.02);
  const inside = (box, { cx, cy }) => cx > box.x && cx < box.x + box.width && cy > box.y && cy < box.y + box.height;
  assert.ok(inside(one.box, left) && inside(two.box, right));
  assert.ok(one.box.x + one.box.width <= right.cx - right.width / 2, "the left box stops before the right face");
  assert.ok(two.box.x >= left.cx + left.width / 2, "the right box starts after the left face");
});

test("a video call's black bars are left out of the boxes", () => {
  const bars = { top: 270, bottom: 270, left: 0, right: 0 };
  const call = pictures(face(480, 500), face(1440, 500)).map((picture) => ({ ...picture, bars }));
  const { left: one, right: two } = planBoxes(call, WIDTH, HEIGHT);
  for (const { box } of [one, two]) assert.ok(box.y >= 270 && box.y + box.height <= 810, `box ${box.y} to ${box.y + box.height}`);
});

test("people who move about too much for boxes that stand still are not boxed", () => {
  const moving = Array.from({ length: 10 }, (_, i) => ({ t: i / 3, pair: [face(150 + i * 90), face(1300 + i * 60)] }));
  assert.equal(planBoxes(moving, WIDTH, HEIGHT), null);
});

// Movement of both mouths, 12 pictures a second. `talking(t)` says whose mouth is moving at time t.
const movement = (seconds, talking) =>
  Array.from({ length: seconds * 12 }, (_, i) => {
    const t = i / 12;
    return { t, speaking: true, left: talking(t) === "left" ? 5 : 0.5, right: talking(t) === "right" ? 5 : 0.5 };
  });
const turns = (frames, end) => findTurns(frames, { start: 0, end }).map(({ speaker, start }) => [speaker, Math.round(start)]);

test("the boxes swap when the other person starts speaking", () => {
  assert.deepEqual(turns(movement(12, (t) => (t < 6 ? "right" : "left")), 12), [["right", 0], ["left", 6]]);
});

test("a short yeah from the listener does not swap the boxes", () => {
  assert.deepEqual(turns(movement(12, (t) => (t >= 6 && t < 7 ? "right" : "left")), 12), [["left", 0]]);
});

test("when nothing is clear, or nobody is speaking, the boxes stay as they are", () => {
  assert.deepEqual(turns(movement(6, () => "both"), 6), [["left", 0]]);
  const silentAfter = movement(12, (t) => (t < 6 ? "right" : "left")).map((frame) => ({ ...frame, speaking: frame.t < 6 }));
  assert.deepEqual(turns(silentAfter, 12), [["right", 0]]);
});

test("black bars above and below are found, and a dark picture is not all bar", () => {
  const size = 64;
  const picture = (isBlack) => {
    const bgr = Buffer.alloc(size * size * 3, 120);
    for (let y = 0; y < size; y++) if (isBlack(y)) bgr.fill(0, y * size * 3, (y + 1) * size * 3);
    return bgr;
  };
  const area = { x: 0, y: 0, width: size, height: size };
  assert.deepEqual(findBlackBars(picture((y) => y < 10 || y >= 54), size, area), { top: 10, bottom: 10, left: 0, right: 0 });
  assert.deepEqual(findBlackBars(picture(() => true), size, area), { top: 0, bottom: 0, left: 0, right: 0 });
  const named = picture((y) => y < 10 || y >= 54);
  named.fill(255, (57 * size + 3) * 3, (57 * size + 40) * 3); // a name written on the bottom bar
  assert.equal(findBlackBars(named, size, area).bottom, 10);
});

test("stretches are cut away from other stretches", () => {
  assert.deepEqual(subtractStretches([{ start: 0, end: 10 }], [{ start: 2, end: 4 }, { start: 8, end: 12 }]), [
    { start: 0, end: 2 },
    { start: 4, end: 8 },
  ]);
});
