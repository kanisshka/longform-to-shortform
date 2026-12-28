// Automatic tests for choosing the speaker's face. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { dropPhotos, pickSpeaker } from "./detectFaces.js";

const size = { sourceWidth: 1280, sourceHeight: 720 };
const anchors = [{ cx: 490, cy: 188, height: 74 }]; // where the face usually is (a talk show's wide shot)
const usual = { cx: 500, cy: 190, height: 75 };
const closeUp = { cx: 666, cy: 226, height: 236 };
const small = { cx: 1000, cy: 400, height: 90 }; // elsewhere, and not a close-up

const pick = (faces, places = anchors) => pickSpeaker(faces, { anchors: places, previous: null, ...size });

test("a face at the usual place is the speaker, even with a bigger face elsewhere", () => {
  assert.deepEqual(pick([closeUp, usual]), { face: usual, closeUp: false });
});

test("with nobody at the usual place, a close-up is the speaker", () => {
  assert.deepEqual(pick([closeUp]), { face: closeUp, closeUp: true });
});

test("with nobody at the usual place, a smaller face elsewhere is still nobody", () => {
  assert.deepEqual(pick([small]), { face: null, closeUp: false });
  assert.deepEqual(pick([]), { face: null, closeUp: false });
});

test("with no usual place, the biggest face is the speaker as before", () => {
  assert.deepEqual(pick([small, closeUp], null), { face: closeUp, closeUp: false });
});

// Pictures 3 a second. `still` faces change by 0.2 (a photo), the others by 6 (a person).
const samples = (list) => list.map(([kind, cx], i) => ({ t: i / 3, closeUp: kind === "close", face: { ...closeUp, cx } }));
const measure = async (_clip, { pictures }) => [{ leftChange: pictures[0].pair[0].cx < 500 ? 0.2 : 6 }];
const faces = (list) => list.map((sample) => (sample.face ? sample.face.cx : null));

test("a close-up that keeps still is dropped as a photo, one that moves is kept", async () => {
  const list = samples([["close", 300], ["close", 300], ["wide", 500], ["close", 700], ["close", 700]]);
  await dropPhotos("clip.mp4", list, { cuts: [], ...size }, measure);
  assert.deepEqual(faces(list), [null, null, 500, 700, 700]);
});

test("a camera cut starts a new measurement, so a photo does not take the person after it with it", async () => {
  const list = samples([["close", 300], ["close", 300], ["close", 700]]);
  await dropPhotos("clip.mp4", list, { cuts: [0.5], ...size }, measure);
  assert.deepEqual(faces(list), [null, null, 700]);
});

test("a close-up too short to measure is kept", async () => {
  const list = samples([["close", 300]]);
  await dropPhotos("clip.mp4", list, { cuts: [], ...size }, async () => []);
  assert.deepEqual(faces(list), [300]);
});
