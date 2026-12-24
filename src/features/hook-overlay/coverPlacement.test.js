import assert from "node:assert/strict";
import { test } from "node:test";
import { faceRectOnCover, placeHookAwayFromFace } from "./coverPlacement.js";

const tracked = {
  mode: "tracked", sourceWidth: 1920, sourceHeight: 1080, crop: { width: 606, height: 1080 },
  keyframes: [{ t: 0, x: 900, y: 0 }], fitSegments: [],
  samples: [{ t: 0, face: { cx: 1206, cy: 256, height: 268 } }],
};

test("a tracked face is mapped into the vertical frame", () => {
  const f = faceRectOnCover(tracked, 0);
  assert.ok(f.top > 0 && f.bottom < 0.4 && f.left > 0 && f.right <= 1);
});

test("in a whole-picture (fit) stretch the face sits inside the centred landscape band", () => {
  const f = faceRectOnCover({ ...tracked, fitSegments: [{ start: 0, end: 5 }] }, 0);
  assert.ok(f.top > 0.3 && f.bottom < 0.5);
});

test("no face means no rectangle and the wanted spot is kept", () => {
  assert.equal(faceRectOnCover({ ...tracked, samples: [] }), null);
  assert.equal(placeHookAwayFromFace({ wanted: 0.46, hookHeight: 0.08, face: null }), 0.46);
});

test("a face seen at another moment is not in the cover's picture, so it does not move the hook", () => {
  const face = tracked.samples[0].face;
  // a slide for 19 seconds, then the speaker: the cover is taken from the slide at second 1
  const slideFirst = { ...tracked, fitSegments: [{ start: 0, end: 19.4 }], cuts: [19.4], samples: [{ t: 1, face: null }, { t: 19.67, face }] };
  assert.equal(faceRectOnCover(slideFirst, 1), null);
  // the speaker comes on just after the cover's moment: still not in the picture
  assert.equal(faceRectOnCover({ ...tracked, cuts: [1.1], samples: [{ t: 1.33, face }] }, 1), null);
  assert.equal(faceRectOnCover({ ...tracked, fitSegments: [{ start: 0, end: 1.1 }], samples: [{ t: 1.33, face }] }, 1), null);
  // one picture where the face was missed: the one just before it, in the same shot, still counts
  assert.ok(faceRectOnCover({ ...tracked, samples: [{ t: 0.67, face }, { t: 1, face: null }] }, 1));
});

test("the hook moves off a face it would cover, to the nearest free side", () => {
  const face = { top: 0.15, bottom: 0.35 };
  const spot = placeHookAwayFromFace({ wanted: 0.22, hookHeight: 0.08, face });
  assert.ok(spot - 0.04 >= face.bottom || spot + 0.04 <= face.top);
  assert.ok(spot >= 0.06 && spot <= 0.8);
  assert.equal(placeHookAwayFromFace({ wanted: 0.7, hookHeight: 0.08, face }), 0.7); // already clear
});

import { pickCoverTime } from "./coverPlacement.js";

test("the cover moment is an early, big face in a tracked shot", () => {
  const plan = {
    fitSegments: [{ start: 3, end: 5 }],
    samples: [
      { t: 0, face: { cx: 1, cy: 1, height: 400 } }, // the very first instant is skipped
      { t: 1, face: { cx: 1, cy: 1, height: 200 } },
      { t: 2, face: { cx: 1, cy: 1, height: 300 } },
      { t: 4, face: { cx: 1, cy: 1, height: 500 } }, // inside a whole-picture stretch
      { t: 9, face: { cx: 1, cy: 1, height: 500 } }, // too late in a 10 s clip
    ],
  };
  assert.equal(pickCoverTime(plan, 10), 2);
  assert.equal(pickCoverTime({ samples: [], fitSegments: [] }, 20), 1);
});
