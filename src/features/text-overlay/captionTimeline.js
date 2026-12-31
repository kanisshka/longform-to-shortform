import { groupCaptionLines } from "../captions/groupCaptionLines.js";

/*
  Word-by-word captions: decide WHICH picture is on the screen WHEN. Pure maths, no drawing and no FFmpeg.

  For every caption line there is one picture per spoken word: the whole line is shown and the word being said right now has the
  highlight colour. When the next word starts, the next picture takes over, so the highlight moves along the line in time with the
  speech. A style with "pop" or "bounce" shows the spoken word a little bigger for its first moments, in three quick steps.
  Between the lines nothing is shown.

  `words` are { start, end, text } in seconds from the start of the clip. `preset` is a caption style
  (captionStylePresets.js). `width` and `height` are the video's size: every size in the preset is a percentage of it.
  Returns { lines, frames } where each frame is { start, end, lineIndex, wordIndex, scale }, in time order, never overlapping.
*/
export const POP_SCALE = { pop: 1.12, bounce: 1.25 }; // how big the highlighted word starts before it settles to 1
const POP_STEPS = 3;
const POP_SECONDS = 0.11;
const TAIL_SECONDS = 0.25; // a line stays a moment after its last word

export function buildCaptionTimeline({ words, preset, width, height }) {
  const fontSize = (preset.font.sizePercent / 100) * height;
  const charWidth = fontSize * (preset.font.charWidth ?? (preset.font.uppercase ? 0.72 : 0.58)); // a safe guess of how wide a letter is
  const maxChars = Math.max(8, Math.floor(((preset.position.maxWidthPercent / 100) * width) / charWidth));
  const lines = groupCaptionLines(words, { wordsPerLine: preset.lines.wordsPerLine, maxChars });
  const popScale = POP_SCALE[preset.highlight.animation];

  const frames = [];
  lines.forEach((line, lineIndex) => {
    const lineEnd = Math.min(line.end + TAIL_SECONDS, lines[lineIndex + 1]?.start ?? Infinity);
    line.words.forEach((word, wordIndex) => {
      const start = Math.max(word.start, frames.at(-1)?.end ?? 0);
      const end = line.words[wordIndex + 1]?.start ?? lineEnd;
      if (end - start < 0.02) return; // two words at the same moment: the next one takes over at once

      let from = start;
      if (popScale && end - start > POP_SECONDS) {
        for (let step = 0; step < POP_STEPS; step++) {
          const to = start + (POP_SECONDS * (step + 1)) / POP_STEPS;
          frames.push({ start: from, end: to, lineIndex, wordIndex, scale: popScale - ((popScale - 1) * step) / POP_STEPS });
          from = to;
        }
      }
      frames.push({ start: from, end, lineIndex, wordIndex, scale: 1 });
    });
  });
  return { lines, frames };
}
