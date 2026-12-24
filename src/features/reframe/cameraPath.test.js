// Automatic tests for planning the camera path. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { findWholePictureStretches, getCropSize, holdSteady, isSpeakerFace, planCameraPath, splitIntoShots } from "./cameraPath.js";
import { measureShakiness } from "./shakiness.js";

const WIDTH = 1280;
const HEIGHT = 720;

// Pictures every third of a second. `faces` has one entry per picture: [cx, cy, height] or null.
function pictures(faces) {
  return faces.map((face, i) => ({ t: i / 3, face: face && { cx: face[0], cy: face[1], height: face[2] } }));
}
const plan = (faces) =>
  planCameraPath({ samples: pictures(faces), sourceWidth: WIDTH, sourceHeight: HEIGHT, clipSeconds: faces.length / 3 });

test("the window is 9:16, as tall as the video when the face is big, and never wider than the video", () => {
  assert.deepEqual(getCropSize(1280, 720, 1), { width: 404, height: 720 });
  assert.deepEqual(getCropSize(1280, 720, 1.5), { width: 270, height: 480 });
  // A video that is already narrow keeps its width and loses height instead
  assert.deepEqual(getCropSize(300, 720, 1), { width: 300, height: 532 });
});

test("a speaker on the right gets a window on the right, and one on the left a window on the left", () => {
  const right = plan(Array(9).fill([1000, 300, 200]));
  const left = plan(Array(9).fill([250, 300, 200]));
  assert.equal(right.mode, "tracked");
  assert.ok(right.keyframes.every((k) => k.x + right.crop.width / 2 > 900), "window should be around x=1000");
  assert.ok(left.keyframes.every((k) => k.x + left.crop.width / 2 < 400), "window should be around x=250");
});

test("a small face makes the window zoom in a little, a big face does not", () => {
  assert.equal(plan(Array(9).fill([640, 300, 200])).crop.height, 720); // face is already big: no zoom
  const small = plan(Array(9).fill([640, 300, 80]));
  assert.ok(small.crop.height < 720 && small.crop.height >= 480, `height ${small.crop.height}`); // zoom is limited to 1.5x
});

test("the window never leaves the video", () => {
  const result = plan(Array(9).fill([55, 55, 100])); // a face in the very corner
  assert.equal(result.mode, "tracked");
  for (const { x, y } of result.keyframes) {
    assert.ok(x >= 0 && y >= 0 && x + result.crop.width <= WIDTH && y + result.crop.height <= HEIGHT);
  }
});

test("a speaker who slowly walks across is followed smoothly, with no sudden jumps", () => {
  const walking = Array.from({ length: 30 }, (_, i) => [300 + i * 20, 300, 200]); // 20 px per picture
  const { keyframes } = plan(walking);
  for (let i = 1; i < keyframes.length; i++) {
    assert.ok(Math.abs(keyframes[i].x - keyframes[i - 1].x) < 30, `jump at ${keyframes[i].t}`);
  }
  assert.ok(keyframes.at(-1).x > keyframes[0].x + 300);
});

test("a hard cut to a speaker on the other side makes the window jump at once, not slide", () => {
  const faces = [...Array(6).fill([1000, 300, 200]), ...Array(6).fill([250, 300, 200])];
  const { keyframes, crop } = plan(faces);
  const centreAt = (t) => keyframes.find((k) => Math.abs(k.t - t) < 0.05).x + crop.width / 2;
  assert.ok(centreAt(1.67) > 900); // still the first shot (the last picture of it is at 1.67 s)
  assert.ok(centreAt(2.0) < 400); // the cut is halfway between the pictures at 1.67 s and 2.0 s: already on the new face
  // No keyframe is "in between" the two places
  assert.ok(keyframes.every((k) => { const c = k.x + crop.width / 2; return c > 900 || c < 400; }));
});

test("shots are split where the face jumps by more than 15% of the width within half a second", () => {
  const withFace = pictures([[100, 0, 1], [140, 0, 1], [700, 0, 1], [720, 0, 1]]);
  assert.deepEqual(splitIntoShots(withFace, WIDTH).map((shot) => shot.length), [2, 2]);
  // The same jump after a long gap with no face is not called a cut (the speaker may just have walked there)
  const gap = [{ t: 0, face: { cx: 100 } }, { t: 3, face: { cx: 700 } }];
  assert.equal(splitIntoShots(gap, WIDTH).length, 1);
});

test("faces missing for a moment do not stop the camera", () => {
  const { mode, keyframes, facesFoundShare } = plan([[500, 300, 200], null, null, [520, 300, 200], null, [540, 300, 200], [545, 300, 200]]);
  assert.equal(mode, "tracked");
  assert.ok(facesFoundShare > 0.5 && facesFoundShare < 1);
  assert.ok(keyframes.every((k) => Number.isFinite(k.x) && Number.isFinite(k.y)));
});

test("with no face, or hardly any, the middle of the picture is cropped", () => {
  const none = plan(Array(9).fill(null));
  assert.equal(none.mode, "centered");
  assert.equal(none.keyframes.length, 1);
  assert.equal(none.keyframes[0].x, Math.floor((WIDTH - none.crop.width) / 2 / 2) * 2);

  const almost = plan([[500, 300, 200], ...Array(19).fill(null)]); // 1 of 20 pictures
  assert.equal(almost.mode, "centered");
});

// ---------- Shakiness ----------

// A fixed pseudo-random wobble, so the test gives the same result every time.
function wobble(count, size) {
  let seed = 3;
  return Array.from({ length: count }, () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2 * size);
}

test("a face that only wobbles by a few pixels does not move the window at all", () => {
  const shake = wobble(60, 12); // up to 12 px either way, 20 seconds of a speaker sitting still
  const faces = shake.map((jitter, i) => [640 + jitter, 300 + wobble(60, 8)[i], 200]);
  const { keyframes, crop } = plan(faces);

  const sideways = measureShakiness(keyframes, crop.width, crop.height);
  assert.equal(sideways.turnsX, 0);
  assert.equal(sideways.turnsY, 0);
  assert.equal(new Set(keyframes.map((k) => k.x)).size, 1, "the window should stay in one place");
});

test("a speaker who really moves is still followed, and the window glides there without turning back", () => {
  // sits at 400, walks to 800 over 5 seconds (27 px per picture, not a cut), then stays
  const faces = [...Array(9).fill([400, 300, 200]), ...Array.from({ length: 15 }, (_, i) => [400 + (i + 1) * 27, 300, 200]), ...Array(9).fill([800, 300, 200])];
  const { keyframes, crop } = plan(faces);
  assert.ok(keyframes.at(-1).x + crop.width / 2 > 750, "the window should end up around the new place");
  assert.equal(measureShakiness(keyframes, crop.width, crop.height).turnsX, 0);
  for (let i = 1; i < keyframes.length; i++) {
    assert.ok(Math.abs(keyframes[i].x - keyframes[i - 1].x) < 15, `jump at ${keyframes[i].t}`); // no step bigger than a few pixels
  }
});

test("the window position is set 30 times a second, so it moves in small steps, not a few big ones", () => {
  const { keyframes } = plan(Array(30).fill([640, 300, 200]));
  assert.ok(Math.abs(keyframes[1].t - keyframes[0].t - 1 / 30) < 0.002);
});

test("a cut from a close-up to a wide shot of the same person is a new shot, even if the face hardly moved sideways", () => {
  const withFace = [
    { t: 0, face: { cx: 600, cy: 265, height: 300 } },
    { t: 0.33, face: { cx: 610, cy: 270, height: 310 } },
    { t: 0.67, face: { cx: 520, cy: 170, height: 138 } },
    { t: 1, face: { cx: 515, cy: 165, height: 136 } },
  ];
  assert.deepEqual(splitIntoShots(withFace, WIDTH).map((shot) => shot.length), [2, 2]);
  // An ordinary change of size (the speaker leans in a little) is not a cut.
  const lean = [{ t: 0, face: { cx: 600, height: 200 } }, { t: 0.33, face: { cx: 604, height: 230 } }];
  assert.equal(splitIntoShots(lean, WIDTH).length, 1);
});

test("holdSteady leaves the camera alone inside the dead zone and follows with slack outside it", () => {
  assert.deepEqual(holdSteady([100, 104, 96, 103, 99], 10), [100, 100, 100, 100, 100]);
  assert.deepEqual(holdSteady([100, 130, 160, 100], 10), [100, 120, 150, 110]);
});

// ---------- The framing rule: a speaker is followed, everything else is shown whole ----------

const speaker = { cx: 640, cy: 300, height: 120 };
// Pictures every third of a second; `faceAt(i)` gives the face of picture i.
const film = (count, faceAt) => Array.from({ length: count }, (_, i) => ({ t: i / 3, face: faceAt(i) }));
const whole = (samples, endTime, cuts) => findWholePictureStretches({ samples, cuts, endTime, sourceWidth: WIDTH, sourceHeight: HEIGHT });

test("a stretch with no speaker (a slide, a screen recording) is shown whole, not cropped", () => {
  assert.deepEqual(whole(film(30, (i) => (i >= 6 && i < 18 ? null : speaker)), 10), [{ start: 2, end: 6 }]); // no face from 2 s to 6 s
});

test("a short moment without a face (a turned head) does not switch to the whole picture", () => {
  assert.deepEqual(whole(film(30, (i) => (i >= 6 && i < 9 ? null : speaker)), 10), []); // 1 second, same camera shot
});

test("a product shot is shown whole from its cut to the next cut, however short it is", () => {
  const samples = film(15, (i) => (i >= 6 && i < 9 ? null : speaker)); // the product is on screen from 1.9 s to 2.75 s
  assert.deepEqual(whole(samples, 5, [1.9, 2.75]), [{ start: 1.9, end: 2.75 }]);
  assert.deepEqual(whole(samples, 5), []); // the same second without cuts is only a turned head
});

test("a product shot with one wrong detection in it is still shown whole", () => {
  const samples = film(15, (i) => (i < 6 || i === 8 ? speaker : null));
  assert.deepEqual(whole(samples, 5, [1.95]), [{ start: 1.95, end: 5 }]);
});

test("a face cut off by the edge of the picture is not a speaker facing the camera", () => {
  const cutOff = { cx: 300, cy: 20, height: 200 }; // 40% of it is above the picture: the camera is showing her hands
  assert.equal(isSpeakerFace(cutOff, WIDTH, HEIGHT), false);
  assert.equal(isSpeakerFace({ cx: 300, cy: 90, height: 200 }, WIDTH, HEIGHT), true); // only 5% outside: a close-up
  assert.equal(isSpeakerFace({ cx: 10, cy: 300, height: 200, width: 160 }, WIDTH, HEIGHT), false); // half out on the left
  assert.deepEqual(whole(film(15, (i) => (i < 6 ? speaker : cutOff)), 5, [1.95]), [{ start: 1.95, end: 5 }]);
});

test("the window moves on the exact cut, not between two pictures", () => {
  const samples = pictures([...Array(6).fill([1000, 300, 200]), ...Array(6).fill([250, 300, 200])]);
  const { keyframes, crop } = planCameraPath({ samples, sourceWidth: WIDTH, sourceHeight: HEIGHT, clipSeconds: 4, cuts: [1.9583] });
  const middle = (key) => key.x + crop.width / 2;
  assert.ok(keyframes.some((key) => key.t === 1.958), "a position exactly on the cut");
  assert.ok(keyframes.filter((key) => key.t < 1.958).every((key) => middle(key) > 900));
  assert.ok(keyframes.filter((key) => key.t >= 1.958).every((key) => middle(key) < 400));
});

test("a clip with too few faces is shown whole, and the plan says so", () => {
  const plan = planCameraPath({ samples: [{ t: 0, face: null }, { t: 0.33, face: null }], sourceWidth: 1280, sourceHeight: 720, clipSeconds: 20 });
  assert.equal(plan.mode, "centered");
  assert.deepEqual(plan.fitSegments, [{ start: 0, end: 20 }]);
});

test("a tiny face (a webcam corner over a screen share) counts as no speaker, so the whole picture is shown", () => {
  const big = { cx: 600, cy: 300, height: 200 };
  const tiny = { cx: 1100, cy: 600, height: 40 };
  const samples = [big, big, tiny, tiny, tiny, tiny, tiny, tiny, big].map((face, i) => ({ t: i / 3, face }));
  assert.deepEqual(whole(samples, 3, [2 / 3, 8 / 3]), [{ start: 2 / 3, end: 8 / 3 }]);
});
