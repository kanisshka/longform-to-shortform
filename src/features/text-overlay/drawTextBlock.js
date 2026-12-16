import { createCanvas } from "@napi-rs/canvas";
import { registerBundledFonts } from "./fonts.js";

/*
  Draws text on a see-through picture of the video's size, the same way for the captions and for the hook.
  Nothing here needs FFmpeg's subtitle feature: the picture is made by our own code with the bundled fonts, and FFmpeg only
  lays it over the video (see overlayImages.js).

  `look` has the font, colors, stroke, shadow and box of a caption style or of a hook line (captionStylePresets.js). Every size
  in it is a percentage, so `fontSize` (a percent of the video height) is all that is needed to turn them into pixels:
  stroke, shadow and box sizes are percentages of the font size.

  `lines` is a list of lines, each a list of words: { text, color, alpha, scale }.
  The block is centred on (x, y). The words of a line are spaced evenly; a word with `scale` above 1 is drawn bigger around its
  own middle (the "pop" of the spoken word) without moving the others.
*/
const LINE_HEIGHT = 1.25; // times the font size
const SPACE = 0.28; // a space is this many font sizes wide

export function drawTextBlock({ width, height, look, fontSize, lines, x, y }) {
  registerBundledFonts();
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  ctx.font = `${fontSize}px "${look.font.family}"`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.lineJoin = "round";
  ctx.miterLimit = 2;

  const space = fontSize * SPACE;
  const lineHeight = fontSize * LINE_HEIGHT;
  const top = y - (lines.length * lineHeight) / 2;
  const placed = lines.map((words, lineIndex) => {
    const widths = words.map((word) => ctx.measureText(word.text).width);
    const total = widths.reduce((sum, each) => sum + each, 0) + space * Math.max(0, words.length - 1);
    let left = x - total / 2;
    return {
      left: x - total / 2,
      right: x + total / 2,
      middle: top + lineHeight * (lineIndex + 0.5),
      words: words.map((word, index) => {
        const entry = { ...word, x: left, width: widths[index] };
        left += widths[index] + space;
        return entry;
      }),
    };
  });

  const { box, stroke, shadow } = look;
  if (box) {
    // One shape for all the lines, so where two boxes overlap the colour is not drawn twice (a see-through box would get darker).
    const padding = (box.paddingPercent / 100) * fontSize;
    const radius = (box.radiusPercent / 100) * fontSize;
    ctx.fillStyle = withAlpha(box.color, box.opacity);
    ctx.beginPath();
    for (const line of placed) {
      ctx.roundRect(line.left - padding, line.middle - lineHeight / 2 - padding * 0.5, line.right - line.left + padding * 2, lineHeight + padding, radius);
    }
    ctx.fill();
  }

  const drawWords = (paint) => {
    for (const line of placed) {
      for (const word of line.words) {
        ctx.save();
        ctx.globalAlpha = word.alpha ?? 1;
        const scale = word.scale ?? 1;
        if (scale !== 1) {
          ctx.translate(word.x + word.width / 2, line.middle);
          ctx.scale(scale, scale);
          paint(word, -word.width / 2, 0);
        } else {
          paint(word, word.x, line.middle);
        }
        ctx.restore();
      }
    }
  };

  const shadowSettings = shadow && {
    shadowColor: withAlpha(shadow.color, shadow.opacity),
    shadowOffsetX: (shadow.offsetPercent / 100) * fontSize,
    shadowOffsetY: (shadow.offsetPercent / 100) * fontSize,
    shadowBlur: ((shadow.blurPercent ?? 0) / 100) * fontSize,
  };
  const applyShadow = () => Object.assign(ctx, shadowSettings);

  if (stroke) {
    // The outline goes under every word's fill, so a neighbour's outline never cuts into a letter.
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = 2 * (stroke.widthPercent / 100) * fontSize; // the stroke is centred on the edge; half of it is covered by the fill
    applyShadow();
    drawWords((word, left, middle) => ctx.strokeText(word.text, left, middle));
    ctx.shadowColor = "transparent";
  }
  drawWords((word, left, middle) => {
    ctx.fillStyle = word.color;
    if (shadowSettings && !stroke) applyShadow();
    ctx.fillText(word.text, left, middle);
  });

  return canvas.encode("png");
}

// "#RRGGBB" and an opacity from 0 to 1 -> "rgba(r, g, b, a)"
export function withAlpha(hex, opacity = 1) {
  const [r, g, b] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}
