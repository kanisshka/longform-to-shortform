// Automatic tests for the caption look chosen for a clip. Run them with:  node --test
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { access, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { describeFinalShort } from "../final-short/runFinalShort.js";
import { getJobFolder, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { withTempJob } from "../viral-clip-detection/withTempJob.js";
import { burnCaptions } from "./burnCaptions.js";
import { chooseCaptionStyle, getCaptionStyleId, isCaptionChoice, readCaptionChoice } from "./captionChoice.js";

const exists = (jobId, name) => access(path.join(getJobFolder(jobId), name)).then(() => true, () => false);

async function withSettings(settings, run) {
  const saved = Object.fromEntries(Object.keys(settings).map((name) => [name, process.env[name]]));
  for (const [name, value] of Object.entries(settings)) value === undefined ? delete process.env[name] : (process.env[name] = value);
  try {
    await run();
  } finally {
    for (const [name, value] of Object.entries(saved)) value === undefined ? delete process.env[name] : (process.env[name] = value);
  }
}

test("only 'off' and the real style ids are caption choices", () => {
  for (const id of ["off", "bold-highlight", "word-pop", "karaoke", "highlight-box", "clean-minimal"]) assert.equal(isCaptionChoice(id), true, id);
  for (const id of ["neon", "", undefined, null, "../x"]) assert.equal(isCaptionChoice(id), false, String(id));
});

test("the style in use is the clip's own pick, then CAPTIONS=off, then CAPTION_STYLE, then the default", async () => {
  await withTempJob(async (jobId) => {
    await withSettings({ CAPTIONS: undefined, CAPTION_STYLE: undefined }, async () => {
      assert.equal(await getCaptionStyleId(jobId, 1), "bold-highlight");
    });
    await withSettings({ CAPTIONS: undefined, CAPTION_STYLE: "Karaoke" }, async () => {
      assert.equal(await getCaptionStyleId(jobId, 1), "karaoke");
    });
    await withSettings({ CAPTIONS: "off", CAPTION_STYLE: "karaoke" }, async () => {
      assert.equal(await getCaptionStyleId(jobId, 1), "off");
      await chooseCaptionStyle(jobId, 1, "word-pop");
      assert.equal(await getCaptionStyleId(jobId, 1), "word-pop"); // the clip's own pick wins over the settings
      assert.equal(await getCaptionStyleId(jobId, 2), "off"); // another clip has no pick
    });
  });
});

test("choosing a style saves it, deletes the old captioned and final videos, and keeps the vertical video", async () => {
  await withTempJob(async (jobId) => {
    for (const name of ["reframe-1.mp4", "captioned-1.mp4", "final-1.mp4", "final-2.mp4"]) {
      await writeFile(path.join(getJobFolder(jobId), name), "x");
    }
    await chooseCaptionStyle(jobId, 1, "karaoke");
    assert.equal(await readCaptionChoice(jobId, 1), "karaoke");
    assert.equal(await exists(jobId, "captioned-1.mp4"), false);
    assert.equal(await exists(jobId, "final-1.mp4"), false);
    assert.equal(await exists(jobId, "reframe-1.mp4"), true);
    assert.equal(await exists(jobId, "final-2.mp4"), true); // another clip is untouched
    await assert.rejects(chooseCaptionStyle(jobId, 1, "neon"), /does not exist/);
    assert.equal(await readCaptionChoice(jobId, 1), "karaoke"); // a bad pick changes nothing
  });
});

test("the page is told the look in use and whether captions are possible for this video", async () => {
  await withTempJob(async (jobId) => {
    await withSettings({ CAPTIONS: undefined, CAPTION_STYLE: undefined }, async () => {
      assert.deepEqual(pick(await describeFinalShort(jobId, 1)), { captionStyle: "bold-highlight", captionsPossible: false });
      await writeJobJson(jobId, "transcript.json", { segments: [], words: [{ start: 0, end: 1, text: "hi" }] });
      await chooseCaptionStyle(jobId, 1, "off");
      assert.deepEqual(pick(await describeFinalShort(jobId, 1)), { captionStyle: "off", captionsPossible: true });
    });
  });
});
const pick = ({ captionStyle, captionsPossible }) => ({ captionStyle, captionsPossible });

test("burnCaptions draws the clip's own look, and nothing when the pick is off", async () => {
  await withTempJob(async (jobId) => {
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=0x335577:s=360x640:r=25:d=3", "-f", "lavfi", "-i", "sine=f=300:d=3", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", path.join(getJobFolder(jobId), "reframe-1.mp4")]);
    await writeJobJson(jobId, "clips.json", { clips: [{ rank: 1, start: 10, end: 13 }] });
    await writeJobJson(jobId, "transcript.json", { segments: [], words: [{ start: 10.5, end: 11, text: "hello" }] });

    await withSettings({ CAPTIONS: undefined, CAPTION_STYLE: undefined }, async () => {
      await chooseCaptionStyle(jobId, 1, "word-pop");
      assert.equal((await burnCaptions(jobId, 1)).captioned, true);
      // Word Pop's highlight is green #22E55E: the spoken word "hello" must be drawn in it at 0.75 s.
      const frame = execFileSync("ffmpeg", ["-v", "error", "-ss", "0.75", "-i", path.join(getJobFolder(jobId), "captioned-1.mp4"), "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { maxBuffer: 10_000_000 });
      let green = 0;
      for (let i = 0; i < frame.length; i += 3) if (frame[i] < 90 && frame[i + 1] > 190 && frame[i + 2] < 140) green++;
      assert.ok(green > 100, "the Word Pop highlight colour is expected on the spoken word");

      await chooseCaptionStyle(jobId, 1, "off");
      const off = await burnCaptions(jobId, 1);
      assert.equal(off.captioned, false);
      assert.match(off.reason, /turned off/);
      assert.equal(await exists(jobId, "captioned-1.mp4"), false);
    });
  });
});

test("each clip can have its own caption place, keeping its style; the default is the bottom", async () => {
  const { chooseCaptionPosition, chooseCaptionStyle, getCaptionPosition, getCaptionStyleId } = await import("./captionChoice.js");
  const { withTempJob } = await import("../viral-clip-detection/withTempJob.js");
  const { withCaptionPosition, CAPTION_STYLE_PRESETS } = await import("../caption-styles/captionStylePresets.js");
  await withTempJob(async (jobId) => {
    assert.equal(await getCaptionPosition(jobId, 1), "bottom");
    await chooseCaptionStyle(jobId, 1, "karaoke");
    await chooseCaptionPosition(jobId, 1, "top");
    assert.equal(await getCaptionPosition(jobId, 1), "top");
    assert.equal(await getCaptionStyleId(jobId, 1), "karaoke");
    assert.equal(await getCaptionPosition(jobId, 2), "bottom");
    await assert.rejects(chooseCaptionPosition(jobId, 1, "sideways"));
  });
  const preset = CAPTION_STYLE_PRESETS[0];
  assert.equal(withCaptionPosition(preset, "middle").position.topPercent, 50);
  assert.equal(withCaptionPosition(preset, "bottom").position.topPercent, preset.position.topPercent);
  assert.equal(withCaptionPosition(preset, undefined).position.topPercent, preset.position.topPercent);
});
