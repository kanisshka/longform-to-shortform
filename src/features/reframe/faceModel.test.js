// Automatic tests for finding faces. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { decodeFaces, findFaces, MODEL_SIZE } from "./faceModel.js";
import { chooseSpeaker } from "./detectFaces.js";

// A made-up answer of the model: nothing anywhere, except what `faces` says. A face is { stride, row, column, score, w, h }.
function fakeAnswer(faces) {
  const answer = {};
  for (const stride of [8, 16, 32]) {
    const cells = (MODEL_SIZE / stride) ** 2;
    answer[`cls_${stride}`] = new Float32Array(cells);
    answer[`obj_${stride}`] = new Float32Array(cells);
    answer[`bbox_${stride}`] = new Float32Array(cells * 4);
  }
  for (const { stride, row, column, score, w, h } of faces) {
    const cell = row * (MODEL_SIZE / stride) + column;
    answer[`cls_${stride}`][cell] = score;
    answer[`obj_${stride}`][cell] = score;
    answer[`bbox_${stride}`].set([0.5, 0.5, Math.log(w / stride), Math.log(h / stride)], cell * 4);
  }
  return answer;
}

test("a face the model is sure about becomes a box around the right spot", () => {
  const [face, ...others] = decodeFaces(fakeAnswer([{ stride: 8, row: 10, column: 20, score: 0.9, w: 32, h: 40 }]));
  assert.equal(others.length, 0);
  // The middle of the cell (column 20 + 0.5) x 8 = 164 across and (row 10 + 0.5) x 8 = 84 down
  assert.ok(Math.abs(face.x + face.width / 2 - 164) < 0.01);
  assert.ok(Math.abs(face.y + face.height / 2 - 84) < 0.01);
  assert.ok(Math.abs(face.width - 32) < 0.01 && Math.abs(face.height - 40) < 0.01);
});

test("the face also gets the middle of its eyes and of its mouth", () => {
  const answer = fakeAnswer([{ stride: 8, row: 10, column: 20, score: 0.9, w: 32, h: 40 }]);
  const cell = 10 * (MODEL_SIZE / 8) + 20;
  answer.kps_8 = new Float32Array((MODEL_SIZE / 8) ** 2 * 10);
  answer.kps_8.set([0, 0, 1, 0, 0.5, 1, 0, 2, 1, 2], cell * 10); // right eye, left eye, nose, mouth corners
  const [face] = decodeFaces(answer);
  assert.deepEqual(face.eyes, { x: (20 + 0.5) * 8, y: 10 * 8 });
  assert.deepEqual(face.mouth, { x: (20 + 0.5) * 8, y: (10 + 2) * 8 });
});

test("faces the model is unsure about are ignored", () => {
  assert.equal(decodeFaces(fakeAnswer([{ stride: 8, row: 10, column: 20, score: 0.4, w: 32, h: 40 }])).length, 0);
});

test("the same face found twice is one face, and two separate faces are two", () => {
  const same = decodeFaces(fakeAnswer([
    { stride: 8, row: 10, column: 20, score: 0.9, w: 32, h: 40 },
    { stride: 8, row: 10, column: 21, score: 0.8, w: 32, h: 40 },
  ]));
  assert.equal(same.length, 1);
  assert.ok(Math.abs(same[0].score - 0.9) < 0.001); // the better one is kept

  const two = decodeFaces(fakeAnswer([
    { stride: 8, row: 10, column: 10, score: 0.9, w: 32, h: 40 },
    { stride: 16, row: 30, column: 30, score: 0.8, w: 64, h: 80 },
  ]));
  assert.equal(two.length, 2);
});

test("the real model loads and finds no face in an empty picture", async () => {
  assert.deepEqual(await findFaces(Buffer.alloc(MODEL_SIZE * MODEL_SIZE * 3, 128)), []);
});

test("the speaker is the largest face, unless a face near the last speaker is almost as large", () => {
  const big = { cx: 900, cy: 300, height: 200 };
  const near = { cx: 300, cy: 300, height: 160 }; // 80% as large as the big one
  const small = { cx: 320, cy: 300, height: 90 };
  assert.equal(chooseSpeaker([], null), null);
  assert.equal(chooseSpeaker([small, big], null), big);
  assert.equal(chooseSpeaker([big, near, small], { cx: 310, cy: 300, height: 150 }), near); // stays with the one that was speaking
  assert.equal(chooseSpeaker([big, small], { cx: 310, cy: 300, height: 150 }), big); // the nearby one is too small
});
