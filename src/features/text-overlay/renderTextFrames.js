import { drawTextBlock } from "./drawTextBlock.js";
import { captionBlock, hookBlock } from "./textBlocks.js";

/*
  Turns a caption style or a hook look into pictures (PNG, see-through, the size of the video) for FFmpeg to lay over the video.
  What is painted is decided by textBlocks.js, which the browser preview uses too.
*/

// One caption picture: the whole `line`, with the word number `wordIndex` highlighted (and drawn at `scale`).
export function renderCaptionFrame({ preset, line, wordIndex, scale, width, height }) {
  return drawTextBlock({ width, height, ...captionBlock({ preset, line, wordIndex, scale, width, height }) });
}

// The hook picture.
export function renderHookFrame({ text, hookLine, width, height }) {
  return drawTextBlock({ width, height, ...hookBlock({ text, hookLine, width, height }) });
}

// A picture with nothing on it, for the moments between caption lines.
export function renderBlankFrame({ width, height }) {
  return drawTextBlock({ width, height, look: { font: { family: "sans-serif" } }, fontSize: 10, lines: [], x: 0, y: 0 });
}
