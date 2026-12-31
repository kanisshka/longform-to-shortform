// Automatic tests for the word-by-word captions. Run them with:  node --test
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { test } from "node:test";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { CAPTION_STYLE_PRESETS } from "../caption-styles/captionStylePresets.js";
import { getJobFolder, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { withTempJob } from "../viral-clip-detection/withTempJob.js";
import { buildCaptionTimeline } from "../text-overlay/captionTimeline.js";
import { renderCaptionFrame } from "../text-overlay/renderTextFrames.js";
import { burnCaptions } from "./burnCaptions.js";
import { groupCaptionLines } from "./groupCaptionLines.js";

const w = (start, end, text) => ({ start, end, text });
const preset = (id) => CAPTION_STYLE_PRESETS.find((each) => each.id === id);
const sayWords = (text, from = 0, each = 0.4) => text.split(" ").map((word, i) => w(from + i * each, from + i * each + 0.3, word));

test("lines have at most wordsPerLine words and keep their order", () => {
  const lines = groupCaptionLines(sayWords("one two three four five six seven"), { wordsPerLine: 3, maxChars: 100 });
  assert.deepEqual(lines.map((line) => line.words.map((word) => word.text).join(" ")), ["one two three", "four five six", "seven"]);
  assert.equal(lines[0].start, 0);
  assert.ok(Math.abs(lines[0].end - 1.1) < 1e-9);
});

test("a line is also ended by a long line of letters, a long pause and the end of a sentence", () => {
  const tooLong = groupCaptionLines(sayWords("incredible extraordinary unbelievable"), { wordsPerLine: 5, maxChars: 26 });
  assert.equal(tooLong.length, 2);

  const pause = groupCaptionLines([w(0, 0.3, "so"), w(0.4, 0.7, "yes"), w(3, 3.3, "then")], { wordsPerLine: 5, maxChars: 100 });
  assert.deepEqual(pause.map((line) => line.words.length), [2, 1]);

  const sentence = groupCaptionLines(sayWords("It works. Really it does"), { wordsPerLine: 5, maxChars: 100 });
  assert.deepEqual(sentence.map((line) => line.words.length), [2, 3]);
});

test("no words give no lines, and no word is ever lost or repeated", () => {
  assert.deepEqual(groupCaptionLines([], { wordsPerLine: 3, maxChars: 20 }), []);
  const words = sayWords("a b c d e f g h i j k l m n o p q r s t");
  const lines = groupCaptionLines(words, { wordsPerLine: 4, maxChars: 9 });
  assert.deepEqual(lines.flatMap((line) => line.words), words);
});

const timeline = (text, id, from = 1) => buildCaptionTimeline({ words: sayWords(text, from), preset: preset(id), width: 720, height: 1280 });

test("one picture per spoken word: the highlight moves along the line, each word takes over when the next one starts", () => {
  const { lines, frames } = timeline("hello big world", "karaoke");
  assert.equal(lines.length, 1);
  assert.deepEqual(frames.map((frame) => frame.wordIndex), [0, 1, 2]); // karaoke has no pop: exactly one picture per word
  assert.ok(Math.abs(frames[0].start - 1) < 1e-9 && Math.abs(frames[0].end - 1.4) < 1e-9);
  assert.ok(Math.abs(frames[1].start - 1.4) < 1e-9 && Math.abs(frames[1].end - 1.8) < 1e-9);
  assert.ok(frames.every((frame) => frame.scale === 1));
});

test("pictures never overlap, and a pop style shows the spoken word bigger first, in steps, then settles", () => {
  for (const each of CAPTION_STYLE_PRESETS) {
    const { frames } = timeline("one two three four five six seven eight nine ten", each.id);
    frames.forEach((frame, index) => {
      assert.ok(frame.end > frame.start);
      if (index > 0) assert.ok(frame.start >= frames[index - 1].end - 1e-9, each.id);
    });
  }
  const { frames } = timeline("hello world", "bold-highlight");
  const first = frames.filter((frame) => frame.wordIndex === 0);
  assert.equal(first.length, 3 + 1);
  assert.ok(first[0].scale > first[1].scale && first[1].scale > first.at(-2).scale - 1e-9 && first.at(-1).scale === 1);
  assert.ok(Math.abs(first[0].scale - 1.12) < 1e-9); // "pop" starts at 112%
  const bounce = timeline("hello world", "word-pop").frames;
  assert.ok(Math.abs(bounce[0].scale - 1.25) < 1e-9); // "bounce" starts at 125%
});

// How much of a PNG is drawn (not see-through), and where: { count, left, right, top, bottom, width, height }.
async function inkOf(png) {
  const image = await loadImage(png);
  const canvas = createCanvas(image.width, image.height);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(image, 0, 0);
  const { data } = ctx.getImageData(0, 0, image.width, image.height);
  const ink = { count: 0, left: Infinity, right: -1, top: Infinity, bottom: -1, width: image.width, height: image.height };
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 16) continue;
    const index = (i - 3) / 4;
    const x = index % image.width;
    const y = Math.floor(index / image.width);
    ink.count++;
    ink.left = Math.min(ink.left, x);
    ink.right = Math.max(ink.right, x);
    ink.top = Math.min(ink.top, y);
    ink.bottom = Math.max(ink.bottom, y);
  }
  return ink;
}

test("every style draws its caption near its place on the picture, centred sideways, with the bundled font", async () => {
  for (const each of CAPTION_STYLE_PRESETS) {
    const words = sayWords("hello big world").map((word) => ({ ...word }));
    const png = await renderCaptionFrame({ preset: each, line: { words }, wordIndex: 1, scale: 1, width: 720, height: 1280 });
    const ink = await inkOf(png);
    assert.ok(ink.count > 500, `${each.id} draws something`);
    assert.ok(Math.abs((ink.left + ink.right) / 2 - 360) < 12, `${each.id} is centred`);
    const middle = (ink.top + ink.bottom) / 2;
    assert.ok(Math.abs(middle - (each.position.topPercent / 100) * 1280) < 40, `${each.id} sits at its height`);
    assert.ok(ink.right - ink.left < 720 * 0.9, `${each.id} fits the width`);
  }
});

test("the spoken word has the highlight colour and the others keep the text colour", async () => {
  const words = sayWords("aaa aaa aaa").map((word) => ({ ...word }));
  const count = async (png, rgb) => {
    const image = await loadImage(png);
    const canvas = createCanvas(image.width, image.height);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(image, 0, 0);
    const { data } = ctx.getImageData(0, 0, image.width, image.height);
    let found = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 250 && rgb.every((value, k) => Math.abs(data[i + k] - value) < 6)) found++;
    return found;
  };
  const karaoke = preset("karaoke"); // text white, highlight #FFD60A
  const first = await renderCaptionFrame({ preset: karaoke, line: { words }, wordIndex: 0, scale: 1, width: 720, height: 1280 });
  const last = await renderCaptionFrame({ preset: karaoke, line: { words }, wordIndex: 2, scale: 1, width: 720, height: 1280 });
  const yellowFirst = await count(first, [0xff, 0xd6, 0x0a]);
  assert.ok(yellowFirst > 100);
  assert.ok(Math.abs(yellowFirst - (await count(last, [0xff, 0xd6, 0x0a]))) < yellowFirst * 0.25); // same word length, same amount of colour
  assert.ok((await count(first, [255, 255, 255])) > 100);
});

test("capital letters follow the style, and odd characters in a word cannot break anything", async () => {
  const loud = await renderCaptionFrame({ preset: preset("bold-highlight"), line: { words: [w(0, 1, "{\\fs200}huge"), w(1, 2, "a\\Nb")] }, wordIndex: 0, scale: 1, width: 720, height: 1280 });
  assert.ok((await inkOf(loud)).count > 500);
});

// ---------- the real thing ----------

async function makeJob(jobId, { words, clip = { rank: 1, start: 100, end: 108 }, cuts } = {}) {
  const folder = getJobFolder(jobId);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=0x335577:s=360x640:r=25:d=4", "-f", "lavfi", "-i", "sine=f=300:d=4", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", path.join(folder, "reframe-1.mp4")]);
  await writeJobJson(jobId, "clips.json", { clips: [clip] });
  if (words) await writeJobJson(jobId, "transcript.json", { segments: [], words });
  if (cuts) await writeJobJson(jobId, "clip-1-cuts.json", cuts);
}

// How many pixels of the frame at `second` differ from the plain background.
function pixelsDrawn(video, second) {
  const raw = execFileSync("ffmpeg", ["-v", "error", "-ss", String(second), "-i", video, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { maxBuffer: 10_000_000 });
  let different = 0;
  for (let i = 0; i < raw.length; i += 3) if (Math.abs(raw[i] - 0x33) > 40 || Math.abs(raw[i + 2] - 0x77) > 40) different++;
  return different;
}

test("burnCaptions draws the words only while they are spoken, and the sound is kept", async () => {
  await withTempJob(async (jobId) => {
    // The clip starts at 100 s of the whole video: words 100.5-101.5 and 103-104 are in it.
    await makeJob(jobId, { words: [w(100.5, 101, "hello"), w(101, 101.5, "there"), w(103, 103.5, "again")] });
    const result = await burnCaptions(jobId, 1);
    assert.deepEqual(result, { captioned: true, videoFileName: "captioned-1.mp4" });

    const video = path.join(getJobFolder(jobId), "captioned-1.mp4");
    assert.ok(pixelsDrawn(video, 0.75) > 200, "text expected while 'hello' is spoken");
    assert.ok(pixelsDrawn(video, 2.2) < 20, "no text expected in the pause");
    assert.ok(pixelsDrawn(video, 3.2) > 200, "text expected while 'again' is spoken");
    const streams = execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type", "-of", "csv=p=0", video]).toString();
    assert.match(streams, /audio/);
  });
});

test("captions line up with a clip that had silences cut out of it", async () => {
  await withTempJob(async (jobId) => {
    // Kept: 100-101 and 105-108. A word at 105.5 is 1.5 s into the shorter clip.
    await makeJob(jobId, {
      words: [w(100.2, 100.8, "first"), w(102, 102.5, "gone"), w(105.5, 106, "later")],
      cuts: { keep: [{ start: 100, end: 101 }, { start: 105, end: 108 }], removedSeconds: 4 },
    });
    await burnCaptions(jobId, 1);
    const video = path.join(getJobFolder(jobId), "captioned-1.mp4");
    assert.ok(pixelsDrawn(video, 0.5) > 200, "'first' at 0.2-0.8 s");
    assert.ok(pixelsDrawn(video, 0.1) < 20, "nothing before the first word starts");
    assert.ok(pixelsDrawn(video, 3.5) < 20, "nothing after the last word");
    assert.ok(pixelsDrawn(video, 1.75) > 200, "'later' at 1.5-2.0 s of the shorter clip");
  });
});

test("burnCaptions does nothing, and says why, when captions are off or there are no word times", async () => {
  await withTempJob(async (jobId) => {
    await makeJob(jobId, {});
    const noWords = await burnCaptions(jobId, 1);
    assert.equal(noWords.captioned, false);
    assert.match(noWords.reason, /no word times/);

    await writeJobJson(jobId, "transcript.json", { segments: [], words: [w(100.5, 101, "hi")] });
    process.env.CAPTIONS = "off";
    try {
      assert.match((await burnCaptions(jobId, 1)).reason, /turned off/);
    } finally {
      delete process.env.CAPTIONS;
    }

    await writeJobJson(jobId, "transcript.json", { segments: [], words: [w(10, 11, "elsewhere")] }); // nobody speaks inside the clip
    assert.match((await burnCaptions(jobId, 1)).reason, /Nobody speaks/);
  });
});

test("an unknown CAPTION_STYLE is an error that lists the real styles", async () => {
  await withTempJob(async (jobId) => {
    await makeJob(jobId, { words: [w(100.5, 101, "hi")] });
    process.env.CAPTION_STYLE = "neon";
    try {
      await assert.rejects(burnCaptions(jobId, 1), /bold-highlight, crisp-white, tall-white, blue-box, white-box, soft-shadow, word-pop, karaoke, highlight-box, clean-minimal, neon-glow, comic-burst, marker, retro-3d, elegant-serif/);
    } finally {
      delete process.env.CAPTION_STYLE;
    }
  });
});
