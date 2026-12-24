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
import { registerBundledFonts } from "../text-overlay/fonts.js";
import { hookBlock } from "../text-overlay/textBlocks.js";

const hookLineOf = (id) => HOOK_STYLE_PRESETS.find((preset) => preset.id === id);
registerBundledFonts();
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

// The hook block of a text in a look, on a 720 x 1280 video.
const blockOf = (text, preset, options) => hookBlock({ ctx: createCanvas(1, 1).getContext("2d"), text, hookLine: preset, width: 720, height: 1280, ...options });

test("every look draws a big centred hook, for as many seconds as its preset says", async () => {
  assert.equal(HOOK_STYLE_PRESETS.length, 8);
  for (const preset of HOOK_STYLE_PRESETS) {
    const png = await renderHookFrame({ text: "Most people quit way too early in business", hookLine: preset, width: 720, height: 1280 });
    const ink = await inkOf(png);
    assert.ok(Math.abs((ink.left + ink.right) / 2 - 360) < 16, `${preset.id} is centred`);
    assert.ok(Math.abs((ink.top + ink.bottom) / 2 - 0.22 * 1280) < 50, `${preset.id} is around 22% of the height`);
    assert.ok(ink.right - ink.left > 720 * 0.6, `${preset.id} is wide`);
    assert.ok(ink.bottom - ink.top > 1280 * 0.13, `${preset.id} is tall`);
    assert.equal(preset.seconds, 3);
  }
});

test("a hook gets the biggest letters that fit, in at most four lines, inside the picture", async () => {
  const longest = "Why almost every first time founder quits before the second year and what to do instead".slice(0, 80);
  for (const preset of HOOK_STYLE_PRESETS) {
    for (const text of ["Stop doing this", "Most people quit way too early in business", longest]) {
      const block = blockOf(text, preset);
      assert.ok(block.lines.length <= 4, `${preset.id}: "${text}" has ${block.lines.length} lines`);
      assert.ok(block.fontSize >= 0.03 * 1280, `${preset.id}: "${text}" can be read on a phone`);
      assert.ok(block.blockHeight <= 0.34 * 1280 + 1, `${preset.id}: "${text}" is not too tall`);
    }
    // a normal hook is far bigger than the old small one (about 38 pixels)
    assert.ok(blockOf("Most people quit way too early in business", preset).fontSize >= 64, `${preset.id} is big`);
    const ink = await inkOf(await renderHookFrame({ text: longest, hookLine: preset, width: 720, height: 1280 }));
    assert.ok(ink.left >= 0 && ink.right <= 719, `${preset.id} fits the width`);
    // less room gives smaller letters
    assert.ok(blockOf(longest, preset, { maxHeight: 0.12 * 1280 }).blockHeight <= 0.12 * 1280 + 1, `${preset.id} shrinks to the room`);
  }
});

test("the key line, numbers and the last word of a one-line hook are in the look's second colour", () => {
  const colours = (block) => block.lines.map((line) => line.map((word) => word.color));
  const two = blockOf("Most people quit way too early", hookLineOf("yellow-pop"), { lineCount: 2 });
  assert.deepEqual([...new Set(colours(two)[0])], ["#FFFFFF"]);
  assert.deepEqual([...new Set(colours(two)[1])], ["#FFE500"]);
  const numbered = blockOf("96 percent lose this game", hookLineOf("yellow-pop"), { lineCount: 2 });
  assert.equal(numbered.lines[0][0].color, "#FFE500");
  assert.deepEqual(colours(blockOf("Stop doing this", hookLineOf("yellow-pop"), { lineCount: 1 })), [["#FFFFFF", "#FFFFFF", "#FFE500"]]);
  assert.deepEqual([...new Set(colours(blockOf("Why does scrolling ruin your sleep?", hookLineOf("loud-comic"), { lineCount: 3 })).flat())], ["#FFFFFF", "#FFE500", "#4ADE3A"]);
  // a word that already has capitals keeps them; the others get one
  assert.equal(blockOf("why the iPhone wins", hookLineOf("soft-shadow"), { lineCount: 1 }).lines[0].map((word) => word.text).join(" "), "Why The iPhone Wins");
});

test("a look with a box draws it, one without does not", async () => {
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
  assert.ok((await yellow("yellow-tag")) > 20000);
  assert.equal(await yellow("soft-shadow"), 0);
});

test("a hook cannot smuggle anything in", async () => {
  const png = await renderHookFrame({ text: "{\\fs300}Huge {\\p1} 100% \"quoted\": it's", hookLine: hookLineOf("soft-shadow"), width: 720, height: 1280 });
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
    assert.equal(await getHookStyleId(jobId, 3), "soft-shadow"); // ...and turned into the matching new look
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
