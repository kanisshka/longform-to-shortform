import { CAPTION_STYLE_PRESETS } from "../caption-styles/captionStylePresets.js";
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
  const hookPreset = hookPresetOf(hookStyle);
  if (hookPreset) {
    const opacity = hookOpacityAt(t, hookPreset.seconds);
    if (opacity > 0) paintTextBlock(ctx, { ...hookBlock({ text: hookText, hookLine: hookPreset, width, height }), opacity });
  }
  const frame = frameAt(timeline, t);
  if (frame) {
    const { preset, lines } = timeline;
    paintTextBlock(ctx, captionBlock({ preset, line: lines[frame.lineIndex], wordIndex: frame.wordIndex, scale: frame.scale, width, height }));
  }
}

/*
  One small square picture of a style, for its tile: the style's own sample words, as big as fit, on a plain dark background.
  (The tile does not show a video: the video is only in the phone preview, which plays the style the user taps.)
  `kind` is "caption" (two words, the second one highlighted the way the style highlights the spoken word) or "hook".
  `styleId` is a caption style id or a hook style id. `size` is the width and height of the picture in pixels.
  The font must already be loaded (see useBundledFonts).
*/
const TILE_WORDS = { caption: ["Watch", "this"], hook: ["Wait", "for it"] };
const TILE_FILL = 0.82; // the text may use this much of the tile's width and height

export function paintTileSample(ctx, { kind, styleId, size }) {
  const background = ctx.createLinearGradient(0, 0, size, size);
  background.addColorStop(0, "#1b212a");
  background.addColorStop(1, "#2d3744");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, size, size);

  const look = kind === "hook" ? hookPresetOf(styleId) : presetOf(styleId);
  if (!look) return;

  const upper = look.font.uppercase;
  const texts = TILE_WORDS[kind].map((text) => (upper ? text.toUpperCase() : text));
  const lines = texts.map((text, index) => {
    const highlighted = kind === "caption" && index === texts.length - 1;
    const faded = highlighted === false && kind === "caption" && look.highlight.mode === "spoken-word-bright";
    return [
      {
        text,
        color: kind === "hook" ? look.colors.text : highlighted ? look.colors.highlight : look.colors.text,
        alpha: faded ? (look.highlight.fadedOpacity ?? 0.6) : 1,
        scale: 1,
      },
    ];
  });

  // The font size at which the widest line, with its outline and box around it, just fits the tile.
  ctx.font = `100px "${look.font.family}"`;
  const widest = Math.max(...texts.map((text) => ctx.measureText(text).width)) / 100; // in font sizes
  const around = Math.max(look.box ? look.box.paddingPercent / 100 : 0, look.stroke ? look.stroke.widthPercent / 100 : 0, look.shadow ? (look.shadow.offsetPercent + (look.shadow.blurPercent ?? 0) * 0.5) / 100 : 0); // a glow reaches out about half its blur
  const byWidth = (size * TILE_FILL) / (widest + 2 * around);
  const byHeight = (size * TILE_FILL) / (texts.length * 1.25 + 2 * around);
  const fontSize = Math.min(byWidth, byHeight);

  paintTextBlock(ctx, { look, fontSize, lines, x: size / 2, y: size / 2 });
}
