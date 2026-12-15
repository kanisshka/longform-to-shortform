// Automatic tests for the hook line looks. Run them with:  node --test
import assert from "node:assert/strict";
import { access, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { CAPTION_STYLE_PRESETS } from "../caption-styles/captionStylePresets.js";
import { describeFinalShort } from "../final-short/runFinalShort.js";
import { getJobFolder } from "../viral-clip-detection/jobStorage.js";
import { withTempJob } from "../viral-clip-detection/withTempJob.js";
import { buildHookAss } from "./buildHookAss.js";
import { chooseHookStyle, DEFAULT_HOOK_STYLE, getHookStyleId, isHookStyle } from "./hookStyleChoice.js";

const hookLineOf = (id) => CAPTION_STYLE_PRESETS.find((preset) => preset.id === id).hookLine;
const exists = (jobId, name) => access(path.join(getJobFolder(jobId), name)).then(() => true, () => false);

test("every line of the hook is centred: one centred Dialogue, lines joined with \\N, shown for the preset's seconds", () => {
  const ass = buildHookAss({ text: "Most people quit way too early in business", hookLine: hookLineOf("karaoke"), width: 720, height: 1280 });
  const dialogue = ass.split("\n").find((line) => line.startsWith("Dialogue:"));
  assert.match(dialogue, /^Dialogue: 0,0:00:00\.00,0:00:03\.00,/);
  assert.match(dialogue, /\{\\an5\\pos\(360,128\)\\fad\(150,250\)\}/); // centred sideways at 50%, 10% down
  assert.match(dialogue, /Most people quit way too\\Nearly in business$/); // Poppins hook: at most 24 letters a line
  assert.match(ass, /PlayResX: 720\nPlayResY: 1280/);
});

test("each look has its own font, capitals and box, taken from the preset", () => {
  const bold = buildHookAss({ text: "Stop doing this today", hookLine: hookLineOf("bold-highlight"), width: 720, height: 1280 });
  assert.match(bold, /Style: Default,Montserrat,/);
  assert.match(bold, /STOP DOING/); // capitals
  assert.match(bold, /,3,[\d.]+,[\d.]+,5,/); // BorderStyle 3 = a box behind the text

  const pop = buildHookAss({ text: "Stop doing this today", hookLine: hookLineOf("word-pop"), width: 720, height: 1280 });
  assert.match(pop, /Style: Default,Luckiest Guy,/);
  assert.match(pop, /,1,[\d.]+,[\d.]+,5,/); // BorderStyle 1 = an outline

  for (const preset of CAPTION_STYLE_PRESETS) {
    const ass = buildHookAss({ text: "A hook for every look", hookLine: preset.hookLine, width: 720, height: 1280 });
    assert.match(ass, new RegExp(`Style: Default,${preset.hookLine.font.family},`));
  }
});

test("a hook cannot smuggle subtitle commands in", () => {
  const ass = buildHookAss({ text: "{\\fs300}Huge {\\p1}", hookLine: hookLineOf("karaoke"), width: 720, height: 1280 });
  assert.ok(!ass.includes("\\fs300") && !ass.includes("\\p1"));
});

test("the hook look is the default until the user picks one, an unknown pick is refused", async () => {
  await withTempJob(async (jobId) => {
    assert.equal(await getHookStyleId(jobId, 1), DEFAULT_HOOK_STYLE);
    await chooseHookStyle(jobId, 1, "word-pop");
    assert.equal(await getHookStyleId(jobId, 1), "word-pop");
    assert.equal(await getHookStyleId(jobId, 2), DEFAULT_HOOK_STYLE); // another clip is untouched
    await assert.rejects(chooseHookStyle(jobId, 1, "neon"), /does not exist/);
    assert.equal(await getHookStyleId(jobId, 1), "word-pop");
    assert.equal(isHookStyle("karaoke"), true);
    assert.equal(isHookStyle("off"), false); // a hook is always there
  });
});

test("picking a hook look deletes the videos that have the old hook, but keeps the captioned vertical video", async () => {
  await withTempJob(async (jobId) => {
    for (const name of ["captioned-1.mp4", "reframe-1.mp4", "hook-1.mp4", "final-1.mp4"]) {
      await writeFile(path.join(getJobFolder(jobId), name), "x");
    }
    await chooseHookStyle(jobId, 1, "highlight-box");
    assert.equal(await exists(jobId, "final-1.mp4"), false);
    assert.equal(await exists(jobId, "hook-1.mp4"), false);
    assert.equal(await exists(jobId, "captioned-1.mp4"), true);
    assert.equal(await exists(jobId, "reframe-1.mp4"), true);
  });
});

test("the page is told the hook look in use", async () => {
  await withTempJob(async (jobId) => {
    assert.equal((await describeFinalShort(jobId, 1)).hookStyle, DEFAULT_HOOK_STYLE);
    await chooseHookStyle(jobId, 1, "clean-minimal");
    assert.equal((await describeFinalShort(jobId, 1)).hookStyle, "clean-minimal");
  });
});
