import { wrapHook } from "../hook-overlay/hookText.js";
import { drawTextBlock } from "./drawTextBlock.js";

/*
  Turns a caption style or a hook look into pictures (PNG, see-through, the size of the video).
  The sizes are percentages of the video's size, like everywhere else.
*/

// One caption picture: the whole `line`, with the word number `wordIndex` highlighted (and drawn at `scale`).
export function renderCaptionFrame({ preset, line, wordIndex, scale, width, height }) {
  const { font, colors, highlight } = preset;
  const fadedOpacity = highlight.fadedOpacity ?? 0.6;
  const words = line.words.map((word, index) => {
    const spoken = index === wordIndex;
    return {
      text: font.uppercase ? word.text.toUpperCase() : word.text,
      color: spoken ? colors.highlight : colors.text,
      alpha: highlight.mode === "spoken-word-bright" && !spoken ? fadedOpacity : 1,
      scale: spoken ? scale : 1,
    };
  });
  return drawTextBlock({
    width,
    height,
    look: preset,
    fontSize: (font.sizePercent / 100) * height,
    lines: [words],
    x: width / 2,
    y: (preset.position.topPercent / 100) * height,
  });
}

// The hook picture: the hook text wrapped into centred lines (wrapHook decides the line breaks).
export function renderHookFrame({ text, hookLine, width, height }) {
  const shown = hookLine.font.uppercase ? text.toUpperCase() : text;
  const lines = wrapHook(shown, hookLine.maxCharsPerLine)
    .split("\n")
    .map((line) => line.split(/\s+/).filter(Boolean).map((word) => ({ text: word, color: hookLine.colors.text })));
  return drawTextBlock({
    width,
    height,
    look: hookLine,
    fontSize: (hookLine.font.sizePercent / 100) * height,
    lines,
    x: width / 2,
    y: (hookLine.topPercent / 100) * height,
  });
}

// A picture with nothing on it, for the moments between caption lines.
export function renderBlankFrame({ width, height }) {
  return drawTextBlock({ width, height, look: { font: { family: "sans-serif" } }, fontSize: 10, lines: [], x: 0, y: 0 });
}
