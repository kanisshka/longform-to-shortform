// Automatic tests for the hook line looks. Run them with:  node --test
import assert from "node:assert/strict";
import { access, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { describeFinalShort } from "../final-short/runFinalShort.js";
import { getJobFolder } from "../viral-clip-detection/jobStorage.js";
import { withTempJob } from "../viral-clip-detection/withTempJob.js";
import { renderHookFrame } from "../text-overlay/renderTextFrames.js";
import { chooseHookPosition, chooseHookStyle, DEFAULT_HOOK_STYLE, getHookPosition, getHookStyleId, isHookStyle } from "./hookStyleChoice.js";
import { HOOK_STYLE_PRESETS } from "./hookStylePresets.js";

const hookLineOf = (id) => HOOK_STYLE_PRESETS.find((preset) => preset.id === id);
const exists = (jobId, name) => access(path.join(getJobFolder(jobId), name)).then(() => true, () => false);

// Where the drawn (not see-through) pixels of a PNG are: { count, left, right, top, bottom }.
async function inkOf(png) {
  const image = await loadImage(png);
  const canvas = createCanvas(image.width, image.height);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(image, 0, 0);
  const { data } = ctx.getImageData(0, 0, image.width, image.height);
  const ink = { count: 0, left: Infinity, right: -1, top: Infinity, bottom: -1 };
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 16) continue;
    const index = (i - 3) / 4;
    ink.count++;
    ink.left = Math.min(ink.left, index % image.width);
    ink.right = Math.max(ink.right, index % image.width);
    ink.top = Math.min(ink.top, Math.floor(index / image.width));
    ink.bottom = Math.max(ink.bottom, Math.floor(index / image.width));
  }
  return ink;
}

test("every look draws a centred hook near the top, for as many seconds as its preset says", async () => {
  assert.equal(HOOK_STYLE_PRESETS.length, 10);
  for (const preset of HOOK_STYLE_PRESETS) {
    const png = await renderHookFrame({ text: "Most people quit way too early in business", hookLine: preset, width: 720, height: 1280 });
    const ink = await inkOf(png);
    assert.ok(ink.count > 1000, `${preset.id} draws something`);
    assert.ok(Math.abs((ink.left + ink.right) / 2 - 360) < 12, `${preset.id} is centred`);
    assert.ok(ink.top < 1280 * 0.2 && ink.bottom < 1280 * 0.3, `${preset.id} is near the top`);
    assert.ok(ink.right - ink.left < 720 * 0.95, `${preset.id} fits the width`);
    assert.equal(preset.seconds, 3);
  }
});

test("a longer hook uses more lines, and each look has its own box", async () => {
  const short = await inkOf(await renderHookFrame({ text: "Stop doing this", hookLine: hookLineOf("dark-glass"), width: 720, height: 1280 }));
  const long = await inkOf(await renderHookFrame({ text: "Most people quit way too early in business", hookLine: hookLineOf("dark-glass"), width: 720, height: 1280 }));
  assert.ok(long.bottom - long.top > (short.bottom - short.top) * 1.5);

  // Yellow Tag has a solid yellow box (#FFE600): its colour must be in the picture. Loud Comic has none.
  const yellow = async (id) => {
    const image = await loadImage(await renderHookFrame({ text: "Stop doing this today", hookLine: hookLineOf(id), width: 720, height: 1280 }));
    const canvas = createCanvas(image.width, image.height);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(image, 0, 0);
    const { data } = ctx.getImageData(0, 0, image.width, image.height);
    let found = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 250 && data[i] > 240 && data[i + 1] > 215 && data[i + 2] < 20) found++;
    return found;
  };
  assert.ok((await yellow("yellow-tag")) > 2000);
  assert.equal(await yellow("loud-comic"), 0);
});

test("a hook cannot smuggle anything in", async () => {
  const png = await renderHookFrame({ text: "{\\fs300}Huge {\\p1} 100% \"quoted\": it's", hookLine: hookLineOf("dark-glass"), width: 720, height: 1280 });
  assert.ok((await inkOf(png)).count > 1000);
});

test("the hook look is the default until the user picks one, an unknown pick is refused", async () => {
  await withTempJob(async (jobId) => {
    assert.equal(await getHookStyleId(jobId, 1), DEFAULT_HOOK_STYLE);
    await chooseHookStyle(jobId, 1, "loud-comic");
    assert.equal(await getHookStyleId(jobId, 1), "loud-comic");
    assert.equal(await getHookStyleId(jobId, 2), DEFAULT_HOOK_STYLE); // another clip is untouched
    await assert.rejects(chooseHookStyle(jobId, 1, "neon"), /does not exist/);
    assert.equal(await getHookStyleId(jobId, 1), "loud-comic");
    assert.equal(isHookStyle("neon-sign"), true);
    assert.equal(isHookStyle("karaoke"), true); // an old id, still understood
    await chooseHookStyle(jobId, 3, "karaoke");
    assert.equal(await getHookStyleId(jobId, 3), "dark-glass"); // ...and turned into the matching new look
    assert.equal(isHookStyle("off"), true); // "no hook" is a pick too
    assert.equal(isHookStyle("nothing"), false);
    await chooseHookStyle(jobId, 4, "off");
    assert.equal(await getHookStyleId(jobId, 4), "off");
  });
});

test("picking a hook look deletes the videos that have the old hook, but keeps the captioned vertical video", async () => {
  await withTempJob(async (jobId) => {
    for (const name of ["captioned-1.mp4", "reframe-1.mp4", "hook-1.mp4", "final-1.mp4"]) {
      await writeFile(path.join(getJobFolder(jobId), name), "x");
    }
    await chooseHookStyle(jobId, 1, "orange-pill");
    assert.equal(await exists(jobId, "final-1.mp4"), false);
    assert.equal(await exists(jobId, "hook-1.mp4"), false);
    assert.equal(await exists(jobId, "captioned-1.mp4"), true);
    assert.equal(await exists(jobId, "reframe-1.mp4"), true);
  });
});

test("the page is told the hook look in use", async () => {
  await withTempJob(async (jobId) => {
    assert.equal((await describeFinalShort(jobId, 1)).hookStyle, DEFAULT_HOOK_STYLE);
    await chooseHookStyle(jobId, 1, "soft-shadow");
    assert.equal((await describeFinalShort(jobId, 1)).hookStyle, "soft-shadow");
  });
});

test("a hook never takes more than two lines, and it sits a bit lower than the very top", async () => {
  const { hookBlock } = await import("../text-overlay/textBlocks.js");
  const longest = "Why almost every first time founder quits before the second year and what to do instead";
  for (const preset of HOOK_STYLE_PRESETS) {
    for (const text of ["Stop doing this", "Most people quit way too early in business", longest.slice(0, 80)]) {
      const block = hookBlock({ text, hookLine: preset, width: 720, height: 1280 });
      assert.ok(block.lines.length <= 2, `${preset.id}: "${text}" has ${block.lines.length} lines`);
      assert.equal(block.y, 0.22 * 1280, `${preset.id} sits at 22% of the height`);
    }
    // even the longest hook, in the widest look, stays inside the picture (a glow spreads a little past the letters, so a bit of room is allowed)
    const ink = await inkOf(await renderHookFrame({ text: longest.slice(0, 80), hookLine: preset, width: 720, height: 1280 }));
    assert.ok(ink.left >= 0 && ink.right <= 719 && ink.right - ink.left <= 720 * 0.97, `${preset.id} fits the width`);
  }
});

test('"No hook" passes the video on as it is, without drawing anything', async () => {
  const { overlayHook } = await import("./overlayHook.js");
  const { readFile } = await import("node:fs/promises");
  await withTempJob(async (jobId) => {
    await chooseHookStyle(jobId, 1, "off");
    await writeFile(path.join(getJobFolder(jobId), "source.mp4"), "the video");
    const result = await overlayHook(jobId, 1, { sourceFileName: "source.mp4", outputFileName: "final-1.mp4" }); // no hooks file, no FFmpeg needed
    assert.equal(result.videoFileName, "final-1.mp4");
    assert.equal(await readFile(path.join(getJobFolder(jobId), "final-1.mp4"), "utf8"), "the video");
  });
});

test("each clip can have its own hook place on the cover, and it keeps the look it picked", async () => {
  await withTempJob(async (jobId) => {
    assert.equal(await getHookPosition(jobId, 1), "middle"); // the default
    await chooseHookStyle(jobId, 1, "loud-comic");
    await chooseHookPosition(jobId, 1, "bottom");
    assert.equal(await getHookPosition(jobId, 1), "bottom");
    assert.equal(await getHookStyleId(jobId, 1), "loud-comic"); // the style pick was not lost
    assert.equal(await getHookPosition(jobId, 2), "middle"); // another clip is not touched
    await assert.rejects(chooseHookPosition(jobId, 1, "sideways"));
  });
});
