// Automatic tests for the home page's style preview. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { createCanvas } from "@napi-rs/canvas";
import { CAPTION_STYLE_PRESETS } from "../caption-styles/captionStylePresets.js";
import { registerBundledFonts } from "../text-overlay/fonts.js";
import { DEMO } from "./demoScript.js";
import { buildPreviewTimeline, frameAt, hookOpacityAt, paintPreviewFrame, paintStyleSample } from "./previewFrame.js";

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

test("every style paints its hook near the top and its caption lower down, and 'no captions' paints no caption", () => {
  for (const { id } of CAPTION_STYLE_PRESETS) {
    const timeline = buildPreviewTimeline({ captionStyle: id, words: DEMO.words, width: W, height: H });
    const speaking = (DEMO.words[1].start + DEMO.words[1].end) / 2;
    const withBoth = inkOf((ctx) => paintPreviewFrame(ctx, { timeline, hookStyle: id, hookText: DEMO.hook, width: W, height: H, t: speaking }));
    assert.ok(withBoth.count > 800, `${id} paints something`);
    assert.ok(withBoth.top < H * 0.25, `${id} has its hook at the top`);
    assert.ok(withBoth.bottom > H * 0.4, `${id} has its caption lower down`);

    const noCaptions = inkOf((ctx) => paintPreviewFrame(ctx, { timeline: null, hookStyle: id, hookText: DEMO.hook, width: W, height: H, t: speaking }));
    assert.ok(noCaptions.bottom < H * 0.35, `${id} without captions only has the hook`);
    const afterHook = inkOf((ctx) => paintPreviewFrame(ctx, { timeline: null, hookStyle: id, hookText: DEMO.hook, width: W, height: H, t: 4.5 }));
    assert.equal(afterHook.count, 0, `${id} hook is gone after 3 seconds`);
  }
});

test("a style sample paints the hook and a caption", () => {
  const sample = inkOf((ctx) => paintStyleSample(ctx, { captionStyle: "word-pop", hookStyle: "word-pop", hookText: DEMO.hook, sampleWords: ["this", "is", "how", "it", "looks"], width: W, height: H }));
  assert.ok(sample.count > 800 && sample.top < H * 0.25 && sample.bottom > H * 0.4);
});
