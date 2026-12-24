import { CAPTION_STYLE_PRESETS, withCaptionPosition } from "../caption-styles/captionStylePresets.js";
import { hookPresetOf } from "../hook-overlay/hookStylePresets.js";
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
export function buildPreviewTimeline({ captionStyle, captionPosition, words, width, height }) {
  const base = presetOf(captionStyle);
  const preset = base && withCaptionPosition(base, captionPosition);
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
  const hookPreset = hookPresetOf(hookStyle);
  if (hookPreset) {
    const opacity = hookOpacityAt(t, hookPreset.seconds);
    if (opacity > 0) paintTextBlock(ctx, { ...hookBlock({ ctx, text: hookText, hookLine: hookPreset, width, height }), opacity });
  }
  const frame = frameAt(timeline, t);
  if (frame) {
    const { preset, lines } = timeline;
    paintTextBlock(ctx, captionBlock({ preset, line: lines[frame.lineIndex], wordIndex: frame.wordIndex, scale: frame.scale, width, height }));
  }
}

/*
  One small 9:16 picture of a style, for its tile: the style painted on a tiny phone screen at its real place (the hook in the middle, the caption where that caption style sits), with the very same code as the preview and the final short. It only paints the text
  (see-through): the tile's background shows a still of the demo video behind it.
  `kind` is "caption" (the second word is the one being spoken) or "hook". `styleId` is a caption style id or a hook style id.
  `width` and `height` are the picture's size in pixels. The font must already be loaded (see useBundledFonts).
*/
const TILE_CAPTION_WORDS = [
  { start: 0, end: 0.5, text: "Watch" },
  { start: 0.5, end: 1, text: "this" },
];
const TILE_HOOK_TEXT = "Wait for it";

// The tile is tiny, so its text is drawn this much bigger than on the real short (the place stays the real one), or it could not be read.
const TILE_TEXT_ZOOM = 1.75;

export function paintTileFrame(ctx, { kind, styleId, width, height, zoom = TILE_TEXT_ZOOM, centered = false }) {
  if (kind === "hook") {
    const preset = hookPresetOf(styleId);
    if (!preset) return;
    // a hook has no fixed place (it goes where there is no face), so its tile shows only the style, in the middle, on two lines
    const maxFontSize = (preset.font.sizePercent / 100) * height * zoom;
    const block = hookBlock({ ctx, text: TILE_HOOK_TEXT, hookLine: preset, width, height, lineCount: 2, maxFontSize, maxHeight: height * 0.88 });
    paintTextBlock(ctx, { ...block, y: height / 2 });
    return;
  }
  const timeline = buildPreviewTimeline({ captionStyle: styleId, words: TILE_CAPTION_WORDS, width, height });
  const frame = frameAt(timeline, 0.75);
  if (!frame) return;
  const block = captionBlock({ preset: timeline.preset, line: timeline.lines[frame.lineIndex], wordIndex: frame.wordIndex, scale: frame.scale, width, height });
  // `centered`: a wide sample strip (the drop-downs), where the caption is shown in the middle instead of at its real place
  paintTextBlock(ctx, { ...block, ...(centered ? { y: height / 2 } : {}), fontSize: block.fontSize * zoom });
}
