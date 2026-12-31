import { SPACE } from "./paintTextBlock.js";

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
      box: spoken ? preset.wordBox : undefined, // a box behind the word being said, for the styles that have one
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

// The hook is at most this many lines, this share of the video's width, and (unless told otherwise) this share of its height.
const HOOK_MAX_LINES = 4;
const HOOK_MAX_WIDTH_SHARE = 0.9;
const HOOK_MAX_HEIGHT_SHARE = 0.34;
// Fewer lines are preferred as long as the letters stay at least this share of the biggest they could be.
const KEEP_SIZE = 0.9;

/*
  The hook picture: the hook text in centred lines, as big as fits. `ctx` is any canvas with the fonts loaded, used to measure words.
    maxHeight    the tallest the block may be, in pixels
    maxFontSize  the biggest the letters may get (the look's own size when not given)
    lineCount    a fixed number of lines (for the small sample tiles)
  Gives back the input of paintTextBlock.js plus `blockHeight`, the height the block takes, in pixels.
*/
export function hookBlock({ ctx, text, hookLine, width, height, maxHeight = HOOK_MAX_HEIGHT_SHARE * height, maxFontSize, lineCount }) {
  const { font, box, stroke, shadow, tilt = 0 } = hookLine;
  const words = shownText(text, hookLine).split(/\s+/).filter(Boolean);
  ctx.font = font.canvas?.(100) ?? `100px "${font.family}"`; // `canvas`: a page whose fonts go by other names
  const widths = words.map((word) => ctx.measureText(word).width / 100); // at a font size of 1 pixel

  // Room taken around the letters, per pixel of font size.
  const sides = 2 * Math.max(box ? box.paddingPercent / 100 : 0, stroke ? stroke.widthPercent / 100 : 0);
  const above = sides + (shadow ? shadow.offsetPercent / 100 : 0);
  const slope = Math.sin((Math.abs(tilt) * Math.PI) / 180);
  const lineHeight = hookLine.lineHeight ?? 1.25;
  const biggest = maxFontSize ?? (font.sizePercent / 100) * height;

  const choices = [];
  const most = Math.min(HOOK_MAX_LINES, words.length);
  for (let count = 1; count <= most; count++) {
    if (lineCount && count !== Math.min(lineCount, most)) continue;
    const lines = splitEvenly(widths, count);
    const widest = Math.max(...lines.map(([first, end]) => lineWidth(widths, first, end))) + sides;
    const tall = count * lineHeight + above + widest * slope; // a tilted block is taller
    choices.push({ lines, tall, fontSize: Math.min(biggest, (HOOK_MAX_WIDTH_SHARE * width) / widest, maxHeight / tall) });
  }
  const best = Math.max(...choices.map((choice) => choice.fontSize));
  const chosen = choices.find((choice) => choice.fontSize >= best * KEEP_SIZE);

  return {
    look: hookLine,
    fontSize: chosen.fontSize,
    lines: chosen.lines.map(([first, end], index) => colourLine(words.slice(first, end), index, chosen.lines.length, hookLine)),
    x: width / 2,
    y: (hookLine.topPercent / 100) * height,
    maxWidth: HOOK_MAX_WIDTH_SHARE * width,
    blockHeight: chosen.fontSize * chosen.tall,
  };
}

// The text as the look writes it: all capitals, Every Word Capitalised, or as it is.
function shownText(text, { font, titleCase }) {
  if (font.uppercase) return text.toUpperCase();
  // a word that already has a capital (iPhone, DNA) is left alone
  if (titleCase) return text.replace(/\S+/g, (word) => (/\p{Lu}/u.test(word) ? word : word.replace(/\p{Ll}/u, (letter) => letter.toUpperCase())));
  return text;
}

// The width of the words from `first` up to (not including) `end`, with the spaces between them.
function lineWidth(widths, first, end) {
  let total = SPACE * (end - first - 1);
  for (let i = first; i < end; i++) total += widths[i];
  return total;
}

// Splits the words into `count` lines so that the longest line is as short as it can be. Returns [first, end] for each line.
function splitEvenly(widths, count) {
  let best = { widest: Infinity, lines: [] };
  const place = (first, lines, widest) => {
    const left = count - lines.length;
    if (left === 1) {
      const last = Math.max(widest, lineWidth(widths, first, widths.length));
      if (last < best.widest) best = { widest: last, lines: [...lines, [first, widths.length]] };
      return;
    }
    for (let end = first + 1; end <= widths.length - left + 1; end++) {
      const next = Math.max(widest, lineWidth(widths, first, end));
      if (next >= best.widest) break; // longer lines from here only get wider
      place(end, [...lines, [first, end]], next);
    }
  };
  place(0, [], 0);
  return best.lines;
}

// The colours of one line: the key line (the second one) and any number take the accent colour.
function colourLine(words, index, count, { colors, accent, lineColors }) {
  const keyLine = count > 1 && index === 1;
  return words.map((word, position) => {
    const keyWord = keyLine || /\d/.test(word) || (count === 1 && words.length > 1 && position === words.length - 1);
    const marked = Boolean(accent) && keyWord;
    const base = lineColors ? lineColors[index % lineColors.length] : colors.text;
    return {
      text: word,
      color: marked && (!lineColors || count === 1) ? accent.color : base,
      accent: Boolean(accent) && keyLine,
      glow: marked && accent.glow ? accent.color : null,
    };
  });
}
