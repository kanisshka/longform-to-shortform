import { CAPTION_STYLE_PRESETS } from "../caption-styles/captionStylePresets.js";
import { buildCaptionTimeline } from "../text-overlay/captionTimeline.js";
import { paintTextBlock } from "../text-overlay/paintTextBlock.js";
import { captionBlock, hookBlock } from "../text-overlay/textBlocks.js";

/*
  The preview on the home page: what the chosen caption style and hook style look like at one moment `t` of the demo.
  It paints with the very same functions as the final shorts (captionTimeline.js, textBlocks.js, paintTextBlock.js), so the
  preview is what the user gets. It only paints the text (see-through); the demo video or background is behind it.
  It uses only standard canvas calls and nothing server-only, so it runs in the browser and in the tests.
*/
const HOOK_FADE_IN = 0.15;
const HOOK_FADE_OUT = 0.25;

export const presetOf = (id) => CAPTION_STYLE_PRESETS.find((preset) => preset.id === id) ?? null;

// Which picture is shown when, for a style and a picture size. Make it once per style/size and reuse it for every moment.
// `captionStyle` is a style id, or "off" for no captions (then there is nothing to show).
export function buildPreviewTimeline({ captionStyle, words, width, height }) {
  const preset = presetOf(captionStyle);
  return preset ? { preset, ...buildCaptionTimeline({ words, preset, width, height }) } : null;
}

// The caption frame shown at second `t`, or null between lines.
export function frameAt(timeline, t) {
  return timeline?.frames.find((frame) => t >= frame.start && t < frame.end) ?? null;
}

// How solid the hook is at second `t`: fades in, stays, fades out, then is gone. The hook is on the screen for `seconds`.
export function hookOpacityAt(t, seconds) {
  if (t < 0 || t >= seconds) return 0;
  if (t < HOOK_FADE_IN) return t / HOOK_FADE_IN;
  if (t > seconds - HOOK_FADE_OUT) return (seconds - t) / HOOK_FADE_OUT;
  return 1;
}

// Paints the hook and the caption of second `t` on `ctx` (which is `width` x `height`). The caller clears it first.
export function paintPreviewFrame(ctx, { timeline, hookStyle, hookText, width, height, t }) {
  const hookPreset = presetOf(hookStyle);
  if (hookPreset) {
    const opacity = hookOpacityAt(t, hookPreset.hookLine.seconds);
    if (opacity > 0) paintTextBlock(ctx, { ...hookBlock({ text: hookText, hookLine: hookPreset.hookLine, width, height }), opacity });
  }
  const frame = frameAt(timeline, t);
  if (frame) {
    const { preset, lines } = timeline;
    paintTextBlock(ctx, captionBlock({ preset, line: lines[frame.lineIndex], wordIndex: frame.wordIndex, scale: frame.scale, width, height }));
  }
}

// One still picture of a style for its card: the hook, and a short caption with its middle word highlighted.
export function paintStyleSample(ctx, { captionStyle, hookStyle, hookText, sampleWords, width, height }) {
  const hookPreset = presetOf(hookStyle);
  if (hookPreset) paintTextBlock(ctx, hookBlock({ text: hookText, hookLine: hookPreset.hookLine, width, height }));
  const preset = presetOf(captionStyle);
  if (preset) {
    const words = sampleWords.slice(0, Math.max(3, preset.lines.wordsPerLine)).map((text) => ({ text }));
    paintTextBlock(ctx, captionBlock({ preset, line: { words }, wordIndex: Math.min(1, words.length - 1), scale: 1, width, height }));
  }
}
