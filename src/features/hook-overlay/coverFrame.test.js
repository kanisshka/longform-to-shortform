import assert from "node:assert/strict";
import { test } from "node:test";
import { chooseCoverPicture, cleanPictures } from "./coverFrame.js";

// A tiny picture: mostly the same background, with `changed` of its 100 spots showing something else.
const small = (changed = 0) => Uint8Array.from({ length: 100 }, (_, i) => (i < changed ? 230 : 60));
const picture = (name, extra = {}) => ({ name, small: small(), graphic: 0.01, whole: false, ...extra });
const names = (pictures) => pictures.map((each) => each.name);

test("pictures with a pop-up, lettering or a blurred whole view are left out", () => {
  const list = [picture("a"), picture("popup", { small: small(20) }), picture("b"), picture("banner", { graphic: 0.09 }), picture("slide", { whole: true }), picture("c"), picture("d")];
  assert.deepEqual(names(cleanPictures(list)), ["a", "b", "c", "d"]);
});

test("when every picture has something on it, the pictures are still given back", () => {
  const list = [picture("a", { whole: true }), picture("b", { whole: true })];
  assert.equal(cleanPictures(list).length, 2);
  assert.deepEqual(cleanPictures([]), []);
});

const face = (top = 0.2, bottom = 0.48, eyesX = 0.5) => ({ left: 0.3, right: 0.7, top, bottom, eyesX });
const seen = (name, extra = {}) => ({ name, faces: [face()], sharpness: 100, eyes: 1, marks: 0, ...extra });

test("the cover has open eyes, a sharp face turned to the camera, and no marks", () => {
  assert.equal(chooseCoverPicture([seen("shut", { eyes: 0.2 }), seen("open")]).name, "open");
  assert.equal(chooseCoverPicture([seen("blurred", { sharpness: 20 }), seen("sharp"), seen("sharp 2")]).name, "sharp");
  assert.equal(chooseCoverPicture([seen("turned", { faces: [face(0.2, 0.48, 0.65)] }), seen("facing")]).name, "facing");
  assert.equal(chooseCoverPicture([seen("marked", { marks: 0.5 }), seen("clean")]).name, "clean");
  assert.equal(chooseCoverPicture([seen("no face", { faces: [] }), seen("face")]).name, "face");
});

test("shut eyes are still better than no picture at all", () => {
  assert.equal(chooseCoverPicture([seen("shut", { eyes: 0 })]).name, "shut");
  assert.equal(chooseCoverPicture([]), null);
});
