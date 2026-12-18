// Automatic tests for the home page's style preview. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { createCanvas } from "@napi-rs/canvas";
import { CAPTION_STYLE_PRESETS } from "../caption-styles/captionStylePresets.js";
import { HOOK_STYLE_PRESETS } from "../hook-overlay/hookStylePresets.js";
import { registerBundledFonts } from "../text-overlay/fonts.js";
import { DEMO } from "./demoScript.js";
import { buildPreviewTimeline, frameAt, hookOpacityAt, paintPreviewFrame, paintTileSample } from "./previewFrame.js";

const W = 360;
const H = 640;
registerBundledFonts();

function inkOf(paint) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  paint(ctx);
  const { data } = ctx.getImageData(0, 0, W, H);
  let count = 0;
  let top = Infinity;
  let bottom = -1;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 16) continue;
    count++;
    const y = Math.floor((i - 3) / 4 / W);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  return { count, top, bottom };
}

test("the demo has words in order, inside the demo's length, none overlapping", () => {
  assert.ok(DEMO.words.length >= 10);
  DEMO.words.forEach((word, index) => {
    assert.ok(word.end > word.start && word.end <= DEMO.seconds, word.text);
    if (index > 0) assert.ok(word.start >= DEMO.words[index - 1].end - 1e-9);
  });
});

test("the hook fades in, stays, fades out and is gone after its seconds", () => {
  assert.equal(hookOpacityAt(0, 3), 0);
  assert.ok(hookOpacityAt(0.075, 3) > 0.4 && hookOpacityAt(0.075, 3) < 0.6);
  assert.equal(hookOpacityAt(1.5, 3), 1);
  assert.ok(hookOpacityAt(2.9, 3) < 0.5);
  assert.equal(hookOpacityAt(3, 3), 0);
  assert.equal(hookOpacityAt(10, 3), 0);
});

test("the caption of a moment is the one being spoken, and nothing is shown in the pauses", () => {
  const timeline = buildPreviewTimeline({ captionStyle: "karaoke", words: DEMO.words, width: W, height: H });
  const first = DEMO.words[0];
  const frame = frameAt(timeline, (first.start + first.end) / 2);
  assert.equal(frame.wordIndex, 0);
  assert.equal(frameAt(timeline, 0.05), null); // before the first word
  assert.equal(frameAt(timeline, DEMO.seconds + 5), null);
  assert.equal(buildPreviewTimeline({ captionStyle: "off", words: DEMO.words, width: W, height: H }), null);
});

test("any hook look goes with any caption look: the hook is near the top, the caption lower down, and 'no captions' paints no caption", () => {
  assert.equal(CAPTION_STYLE_PRESETS.length, 10);
  assert.equal(HOOK_STYLE_PRESETS.length, 10);
  const speaking = (DEMO.words[1].start + DEMO.words[1].end) / 2;
  CAPTION_STYLE_PRESETS.forEach(({ id: captionId }, index) => {
    const hookId = HOOK_STYLE_PRESETS[index].id; // each caption look is tried with a different hook look
    const timeline = buildPreviewTimeline({ captionStyle: captionId, words: DEMO.words, width: W, height: H });
    const withBoth = inkOf((ctx) => paintPreviewFrame(ctx, { timeline, hookStyle: hookId, hookText: DEMO.hook, width: W, height: H, t: speaking }));
    assert.ok(withBoth.count > 800, `${captionId} + ${hookId} paint something`);
    assert.ok(withBoth.top < H * 0.25, `${hookId} has its hook at the top`);
    assert.ok(withBoth.bottom > H * 0.4, `${captionId} has its caption lower down`);
  });
  for (const { id } of HOOK_STYLE_PRESETS) {
    const noCaptions = inkOf((ctx) => paintPreviewFrame(ctx, { timeline: null, hookStyle: id, hookText: DEMO.hook, width: W, height: H, t: speaking }));
    assert.ok(noCaptions.bottom < H * 0.35, `${id} without captions only has the hook`);
    const afterHook = inkOf((ctx) => paintPreviewFrame(ctx, { timeline: null, hookStyle: id, hookText: DEMO.hook, width: W, height: H, t: 4.5 }));
    assert.equal(afterHook.count, 0, `${id} hook is gone after 3 seconds`);
  }
});

test("the old hook ids still draw the matching new look", () => {
  const timeline = buildPreviewTimeline({ captionStyle: "off", words: DEMO.words, width: W, height: H });
  const old = inkOf((ctx) => paintPreviewFrame(ctx, { timeline, hookStyle: "word-pop", hookText: DEMO.hook, width: W, height: H, t: 1.5 }));
  const current = inkOf((ctx) => paintPreviewFrame(ctx, { timeline, hookStyle: "loud-comic", hookText: DEMO.hook, width: W, height: H, t: 1.5 }));
  assert.ok(old.count > 800);
  assert.equal(old.count, current.count);
});

// The tile is a plain dark square, so "ink" here is what differs from the background: the text must be big and well inside the tile.
test("every tile shows its style's text big and fully inside the square", () => {
  const SIZE = 184;
  const tiles = [...CAPTION_STYLE_PRESETS.map(({ id }) => ["caption", id]), ...HOOK_STYLE_PRESETS.map(({ id }) => ["hook", id])];
  assert.equal(tiles.length, 20);
  for (const [kind, styleId] of tiles) {
    const canvas = createCanvas(SIZE, SIZE);
    const ctx = canvas.getContext("2d");
    paintTileSample(ctx, { kind, styleId, size: SIZE });
    const plain = createCanvas(SIZE, SIZE);
    paintTileSample(plain.getContext("2d"), { kind, styleId: "none-such", size: SIZE }); // just the background
    const { data } = ctx.getImageData(0, 0, SIZE, SIZE);
    const background = plain.getContext("2d").getImageData(0, 0, SIZE, SIZE).data;
    let left = SIZE, right = -1, top = SIZE, bottom = -1, count = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (Math.abs(data[i] - background[i]) + Math.abs(data[i + 1] - background[i + 1]) + Math.abs(data[i + 2] - background[i + 2]) < 30) continue;
      const index = i / 4;
      count++;
      left = Math.min(left, index % SIZE);
      right = Math.max(right, index % SIZE);
      top = Math.min(top, Math.floor(index / SIZE));
      bottom = Math.max(bottom, Math.floor(index / SIZE));
    }
    assert.ok(count > SIZE * SIZE * 0.08, `${kind} ${styleId} is big enough to read`);
    assert.ok(left >= 2 && top >= 2 && right <= SIZE - 3 && bottom <= SIZE - 3, `${kind} ${styleId} stays inside the tile`);
  }
});
