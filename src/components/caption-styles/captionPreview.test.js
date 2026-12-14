import assert from "node:assert/strict";
import test from "node:test";
import { makeTextShadow, pickCaptionLines, withOpacity } from "./captionPreview.js";

const WORDS = "Most people quit in week two".split(" ");

// The words of each line, and which one is highlighted, in a form that is easy to compare.
function describe(lines) {
  return lines.map((line) => line.map((item) => (item.highlighted ? `[${item.word}]` : item.word)));
}

test("an opacity is written as two more hex digits", () => {
  assert.equal(withOpacity("#000000", 0.45), "#00000073");
  assert.equal(withOpacity("#FFE600", 1), "#FFE600ff");
  assert.equal(withOpacity("#FFFFFF", 0), "#FFFFFF00");
});

test("a caption of 3 words a line and 2 lines shows six words, split in two lines", () => {
  const lines = pickCaptionLines({ wordsPerLine: 3, maxLines: 2 }, WORDS, 2);
  assert.deepEqual(describe(lines), [
    ["Most", "people", "[quit]"],
    ["in", "week", "two"],
  ]);
});

test("a caption of 2 words in 1 line shows the pair that holds the highlighted word", () => {
  const lines = pickCaptionLines({ wordsPerLine: 2, maxLines: 1 }, WORDS, 2);
  assert.deepEqual(describe(lines), [["[quit]", "in"]]);
});

test("a wide caption of 6 words a line keeps everything on one line", () => {
  const lines = pickCaptionLines({ wordsPerLine: 6, maxLines: 2 }, WORDS, 2);
  assert.deepEqual(describe(lines), [["Most", "people", "[quit]", "in", "week", "two"]]);
});

test("the last, shorter group of words is shown as it is", () => {
  // groups of 4 words: "Most people quit in" and "week two"; the highlighted word is in the second one
  const lines = pickCaptionLines({ wordsPerLine: 4, maxLines: 1 }, WORDS, 5);
  assert.deepEqual(describe(lines), [["week", "[two]"]]);
});

test("a style without outline and shadow has no text-shadow", () => {
  assert.equal(makeTextShadow({ sizePercent: 3 }, null, null), "none");
});

test("an outline is a ring of 16 copies, as thick as the preset says", () => {
  // 3.8% of the height, outline 10% of that: 0.38 cqh
  const shadow = makeTextShadow({ sizePercent: 3.8 }, { color: "#000000", widthPercent: 10 }, null);
  const copies = shadow.split(", ");
  assert.equal(copies.length, 16);
  assert.equal(copies[0], "0.38cqh 0cqh 0 #000000"); // straight to the right
  assert.ok(copies.every((copy) => copy.endsWith(" 0 #000000")));
});

test("a drop shadow is added after the outline, moved and blurred in proportion to the font size", () => {
  const shadow = makeTextShadow({ sizePercent: 2.6 }, null, { color: "#000000", opacity: 0.6, offsetPercent: 6, blurPercent: 25 });
  assert.equal(shadow, "0.156cqh 0.156cqh 0.65cqh #00000099");
});
