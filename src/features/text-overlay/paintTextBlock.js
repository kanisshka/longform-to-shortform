/*
  Paints text on a canvas, the same way for the captions and for the hook. It only uses the standard canvas drawing calls, and it
  imports nothing, so the SAME code runs on the server (drawTextBlock.js, which makes the pictures that go into the final video)
  and in the browser (the preview on the home page). That is why the preview looks exactly like the result.
  Nothing here needs FFmpeg's subtitle feature.

  `look` has the font, colors, stroke, shadow and box of a caption style or of a hook line (captionStylePresets.js). Every size
  in it is a percentage, so `fontSize` (a percent of the video height) is all that is needed to turn them into pixels:
  stroke, shadow and box sizes are percentages of the font size.

  `lines` is a list of lines, each a list of words: { text, color, alpha, scale, accent, glow, box }. `glow` is a colour: the word glows in it.
  `box` ({ color, paddingPercent, radiusPercent }) is a solid box behind that one word. A soft `shadow` may ask to be drawn
  several times over (`shadow.passes`), which makes it darker.
  `font.canvas(size)`, when given, is the canvas font string (for a page whose fonts go by other names).
  A look may also have `lineHeight`, `tilt` (degrees) and `box.accentOnly` (the box only behind the lines marked `accent`).
  The block is centred on (x, y). The words of a line are spaced evenly; a word with `scale` above 1 is drawn bigger around its
  own middle (the "pop" of the spoken word) without moving the others. `opacity` (0 to 1) fades the whole block (the hook fades in and out). The font must already be loaded under look.font.family.
*/
const LINE_HEIGHT = 1.25; // times the font size
export const SPACE = 0.28; // a space is this many font sizes wide

export function paintTextBlock(ctx, { look, fontSize, lines, x, y, opacity = 1, maxWidth }) {
  const fontAt = look.font.canvas ?? ((size) => `${size}px "${look.font.family}"`);
  ctx.font = fontAt(fontSize);
  if (maxWidth) fontSize *= fitScale(ctx, look, lines, fontSize, maxWidth);
  ctx.font = fontAt(fontSize);
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.lineJoin = "round";
  ctx.miterLimit = 2;

  const space = fontSize * SPACE;
  const lineHeight = fontSize * (look.lineHeight ?? LINE_HEIGHT);
  ctx.save();
  if (look.tilt) {
    ctx.translate(x, y);
    ctx.rotate((look.tilt * Math.PI) / 180);
    ctx.translate(-x, -y);
  }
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
    ctx.fillStyle = withAlpha(box.color, box.opacity * opacity);
    ctx.beginPath();
    for (const line of placed) {
      if (box.accentOnly && !line.words.some((word) => word.accent)) continue;
      ctx.roundRect(line.left - padding, line.middle - lineHeight / 2 - padding * 0.5, line.right - line.left + padding * 2, lineHeight + padding, radius);
    }
    ctx.fill();
  }

  const drawWords = (paint) => {
    for (const line of placed) {
      for (const word of line.words) {
        ctx.save();
        ctx.globalAlpha = (word.alpha ?? 1) * opacity;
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

  // The box behind one word (the word being said, in some caption styles).
  for (const line of placed) {
    for (const word of line.words) {
      if (!word.box) continue;
      const padding = (word.box.paddingPercent / 100) * fontSize;
      ctx.fillStyle = withAlpha(word.box.color, opacity);
      ctx.beginPath();
      ctx.roundRect(word.x - padding, line.middle - fontSize * 0.62, word.width + padding * 2, fontSize * 1.24, (word.box.radiusPercent / 100) * fontSize);
      ctx.fill();
    }
  }

  const shadowSettings = shadow && {
    shadowColor: withAlpha(shadow.color, shadow.opacity * opacity),
    shadowOffsetX: (shadow.offsetPercent / 100) * fontSize,
    shadowOffsetY: (shadow.offsetPercent / 100) * fontSize,
    shadowBlur: ((shadow.blurPercent ?? 0) / 100) * fontSize,
  };
  // A glowing word has its glow where the others have the shadow.
  const applyShadow = (word) =>
    Object.assign(ctx, word.glow ? { shadowColor: withAlpha(word.glow, opacity), shadowOffsetX: 0, shadowOffsetY: 0, shadowBlur: fontSize * 0.55 } : shadowSettings);

  if (stroke) {
    // The outline goes under every word's fill, so a neighbour's outline never cuts into a letter.
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = 2 * (stroke.widthPercent / 100) * fontSize; // the stroke is centred on the edge; half of it is covered by the fill
    drawWords((word, left, middle) => {
      if (word.box || (box?.accentOnly && word.accent)) return; // the box behind it does the job of the outline
      applyShadow(word);
      ctx.strokeText(word.text, left, middle);
    });
    ctx.shadowColor = "transparent";
  }
  const passes = stroke ? 1 : (shadow?.passes ?? 1);
  for (let pass = 0; pass < passes; pass++) {
    drawWords((word, left, middle) => {
      ctx.fillStyle = word.color;
      if (word.glow || (shadowSettings && !stroke)) applyShadow(word);
      ctx.fillText(word.text, left, middle);
    });
  }
  ctx.restore();
}

// When the widest line, with its box or outline around it, is wider than `maxWidth`, the number to multiply the font size with so it just fits (never above 1).
function fitScale(ctx, look, lines, fontSize, maxWidth) {
  const space = fontSize * SPACE; // the caller has set the font
  const widest = Math.max(
    ...lines.map((words) => words.reduce((sum, word) => sum + ctx.measureText(word.text).width, 0) + space * Math.max(0, words.length - 1)),
  );
  const around = 2 * fontSize * Math.max(look.box ? look.box.paddingPercent / 100 : 0, look.stroke ? look.stroke.widthPercent / 100 : 0);
  return Math.min(1, maxWidth / (widest + around));
}

// "#RRGGBB" and an opacity from 0 to 1 -> "rgba(r, g, b, a)"
export function withAlpha(hex, opacity = 1) {
  const [r, g, b] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}
