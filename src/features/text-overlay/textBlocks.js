import { wrapHook } from "../hook-overlay/hookText.js";

/*
  What to paint for one caption picture and for the hook picture (the input of paintTextBlock.js). It only does sums and
  imports nothing that needs a server, so the browser preview and the final video are laid out by the very same code.
  The sizes are percentages of the video's size, like everywhere else.
*/

// One caption picture: the whole `line`, with the word number `wordIndex` highlighted (and drawn at `scale`).
export function captionBlock({ preset, line, wordIndex, scale = 1, width, height }) {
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
  return {
    look: preset,
    fontSize: (font.sizePercent / 100) * height,
    lines: [words],
    x: width / 2,
    y: (preset.position.topPercent / 100) * height,
  };
}

// The hook picture: the hook text wrapped into centred lines (wrapHook decides the line breaks).
export function hookBlock({ text, hookLine, width, height }) {
  const shown = hookLine.font.uppercase ? text.toUpperCase() : text;
  const lines = wrapHook(shown, hookLine.maxCharsPerLine)
    .split("\n")
    .map((line) => line.split(/\s+/).filter(Boolean).map((word) => ({ text: word, color: hookLine.colors.text })));
  return {
    look: hookLine,
    fontSize: (hookLine.font.sizePercent / 100) * height,
    lines,
    x: width / 2,
    y: (hookLine.topPercent / 100) * height,
  };
}
