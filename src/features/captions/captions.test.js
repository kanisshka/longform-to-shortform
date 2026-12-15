// Automatic tests for the word-by-word captions. Run them with:  node --test
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { CAPTION_STYLE_PRESETS } from "../caption-styles/captionStylePresets.js";
import { getJobFolder, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { withTempJob } from "../viral-clip-detection/withTempJob.js";
import { assTime, buildAss } from "./buildAss.js";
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

test("assTime writes hours, minutes, seconds and hundredths", () => {
  assert.equal(assTime(0), "0:00:00.00");
  assert.equal(assTime(75.126), "0:01:15.13");
  assert.equal(assTime(3725.5), "1:02:05.50");
  assert.equal(assTime(-1), "0:00:00.00");
});

test("the subtitle file has one Dialogue per word, and the highlight moves along the line in time", () => {
  const ass = buildAss({ words: sayWords("hello big world", 1), preset: preset("karaoke"), width: 720, height: 1280 });
  const dialogues = ass.split("\n").filter((line) => line.startsWith("Dialogue:"));
  assert.equal(dialogues.length, 3);
  assert.match(ass, /PlayResX: 720\nPlayResY: 1280/);
  assert.match(ass, /Style: Default,Poppins,/);
  // Karaoke's highlight is yellow #FFD60A, which ASS writes as BBGGRR = 0AD6FF.
  const highlighted = dialogues.map((line) => line.match(/\{\\1c&H0AD6FF&[^}]*\}(\w+)/)?.[1]);
  assert.deepEqual(highlighted, ["hello", "big", "world"]);
  // Each word takes over exactly when the next one starts.
  assert.match(dialogues[0], /Dialogue: 1,0:00:01\.00,0:00:01\.40,/);
  assert.match(dialogues[1], /Dialogue: 1,0:00:01\.40,0:00:01\.80,/);
});

test("capital letters, pop, and a box on its own layer follow the style", () => {
  const loud = buildAss({ words: sayWords("hello world"), preset: preset("bold-highlight"), width: 720, height: 1280 });
  assert.match(loud, /HELLO/);
  assert.match(loud, /\\fscx112\\fscy112\\t\(0,110,/); // the spoken word pops

  const boxed = buildAss({ words: sayWords("hello world"), preset: preset("highlight-box"), width: 720, height: 1280 });
  assert.match(boxed, /Style: Default,Inter,.*,3,/); // BorderStyle 3: a box
  assert.equal(boxed.split("\n").filter((line) => line.startsWith("Dialogue: 0,")).length, 1); // one box for the line...
  assert.equal(boxed.split("\n").filter((line) => line.startsWith("Dialogue: 1,")).length, 2); // ...and one event per word on top
});

test("commands cannot be smuggled in through the words", () => {
  const ass = buildAss({ words: [w(0, 1, "{\\fs200}huge"), w(1, 2, "a\\Nb")], preset: preset("karaoke"), width: 720, height: 1280 });
  assert.ok(!ass.includes("\\fs200"));
  assert.ok(!ass.includes("a\\Nb"));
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
    const ass = readFileSync(path.join(getJobFolder(jobId), "captions-1.ass"), "utf8");
    assert.match(ass, /Dialogue: 1,0:00:00\.20,/); // "first"
    assert.match(ass, /Dialogue: 1,0:00:01\.50,/); // "later"
    assert.ok(!ass.includes("GONE") && !ass.includes("gone"));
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
      await assert.rejects(burnCaptions(jobId, 1), /bold-highlight, word-pop, karaoke, highlight-box, clean-minimal/);
    } finally {
      delete process.env.CAPTION_STYLE;
    }
  });
});
