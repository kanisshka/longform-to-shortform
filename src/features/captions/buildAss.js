import { groupCaptionLines } from "./groupCaptionLines.js";

/*
  Word-by-word captions, Step 2: write the subtitle file (.ass, "Advanced SubStation Alpha") for FFmpeg.

  It is a plain text file. For every caption line there is one "Dialogue" per spoken word: the whole line is shown,
  and the word being said right now has the highlight colour (and, for some styles, pops up a little). When the next word
  starts, the next Dialogue takes over, so the highlight moves along the line in time with the speech.

  `preset` is one of the caption styles in captionStylePresets.js. `width` and `height` are the video's size:
  every size in the preset is a percentage, so the same style fits any video.
  A style whose highlight mode is "key-word" (only the most important word) or "spoken-word-box" (a box round the spoken word)
  is drawn as "spoken-word" for now: the spoken word gets the highlight colour.
*/
const POP_SCALE = { pop: 112, bounce: 125 }; // how big, in percent, the highlighted word starts before it settles
const POP_MILLISECONDS = 110;
const TAIL_SECONDS = 0.25; // a line stays a moment after its last word
const FADED_ALPHA = 0.6; // "spoken-word-bright": the other words are this solid

export function buildAss({ words, preset, width, height }) {
  const fontSize = (preset.font.sizePercent / 100) * height;
  const charWidth = fontSize * (preset.font.uppercase ? 0.72 : 0.58); // a safe guess of how wide a letter is
  const maxChars = Math.max(8, Math.floor(((preset.position.maxWidthPercent / 100) * width) / charWidth));
  const lines = groupCaptionLines(words, { wordsPerLine: preset.lines.wordsPerLine, maxChars });

  const x = Math.round(width / 2);
  const y = Math.round((preset.position.topPercent / 100) * height);
  const events = lines.flatMap((line, lineIndex) => {
    const lineEnd = Math.min(line.end + TAIL_SECONDS, lines[lineIndex + 1]?.start ?? Infinity);
    const wordEvents = line.words.map((word, wordIndex) => {
      const nextWord = line.words[wordIndex + 1];
      const start = word.start;
      const end = nextWord ? nextWord.start : Math.min(line.end + TAIL_SECONDS, lines[lineIndex + 1]?.start ?? Infinity);
      if (end - start < 0.02) return null; // two words at the same moment: the next one takes over at once
      const text = line.words.map((each, index) => styleWord(each, index === wordIndex, preset)).join(" ");
      return `Dialogue: 1,${assTime(start)},${assTime(end)},Default,,0,0,0,,{\\an5\\pos(${x},${y})}${text}`;
    });
    if (!preset.box) return wordEvents;

    // A box is drawn once for the whole line, on a layer below the words (the text of this one is invisible, only its box shows).
    // If every word drew its own box, the boxes would overlap and show darker stripes. The words are drawn without a box.
    const boxText = escapeAss(line.words.map((each) => (preset.font.uppercase ? each.text.toUpperCase() : each.text)).join(" "));
    const box = `Dialogue: 0,${assTime(line.start)},${assTime(lineEnd)},Default,,0,0,0,,{\\an5\\pos(${x},${y})\\1a&HFF&\\4a&HFF&}${boxText}`;
    return [box, ...wordEvents];
  });

  return [
    "[Script Info]",
    "ScriptType: v4.00+",
    `PlayResX: ${width}`,
    `PlayResY: ${height}`,
    "WrapStyle: 2", // never wrap by itself: we chose the lines
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    assStyleLine(preset, fontSize),
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ...events.filter(Boolean),
    "",
  ].join("\n");
}

// The one "Style" line of the file. `look` has the font, colors, stroke, shadow and box of a caption style or of a hook line.
export function assStyleLine(look, fontSize) {
  const { font, colors, stroke, shadow, box } = look;
  const bold = font.weight >= 600 ? -1 : 0; // our font files are the bold ones; a regular-only font must not be made fatter
  // With a box, ASS draws it with the outline colour and the outline size is the padding of the box.
  const borderStyle = box ? 3 : 1;
  const outlineColour = box ? assColour(box.color, box.opacity) : assColour(stroke?.color ?? "#000000", stroke ? 1 : 0);
  const outline = box ? (box.paddingPercent / 100) * fontSize : stroke ? (stroke.widthPercent / 100) * fontSize : 0;
  const shadowSize = shadow ? (shadow.offsetPercent / 100) * fontSize : 0;
  const backColour = assColour(shadow?.color ?? "#000000", shadow ? shadow.opacity : 0);

  return `Style: Default,${font.family},${fontSize.toFixed(1)},${assColour(colors.text)},${assColour(colors.highlight ?? colors.text)},${outlineColour},${backColour},${bold},0,0,0,100,100,0,0,${borderStyle},${outline.toFixed(1)},${shadowSize.toFixed(1)},5,10,10,10,1`;
}

// One word of a line: the spoken word gets the highlight colour (and pops); the others keep the normal look.
function styleWord(word, isSpoken, preset) {
  const { colors, highlight, font } = preset;
  const text = escapeAss(font.uppercase ? word.text.toUpperCase() : word.text);
  const faded = highlight.mode === "spoken-word-bright";
  const noBox = preset.box ? "\\3a&HFF&\\4a&HFF&" : ""; // the box belongs to the layer below, so the words draw none

  if (!isSpoken) {
    return `{\\1c${inlineColour(colors.text)}\\fscx100\\fscy100${noBox}${faded ? `\\alpha${inlineAlpha(highlight.fadedOpacity ?? FADED_ALPHA)}` : ""}}${text}`;
  }
  const pop = POP_SCALE[highlight.animation];
  const scale = pop ? `\\fscx${pop}\\fscy${pop}\\t(0,${POP_MILLISECONDS},\\fscx100\\fscy100)` : "\\fscx100\\fscy100";
  return `{\\1c${inlineColour(colors.highlight)}${scale}${noBox}${faded ? "\\alpha&H00&" : ""}}${text}`;
}

// ASS cannot show { } or backslashes inside the text (they start commands), and has no use for line breaks.
export function escapeAss(text) {
  return text.replace(/[{}]/g, "").replace(/\\/g, "").replace(/\s+/g, " ");
}

// "#FFE600" -> "&H0000E6FF" (ASS writes colours as AABBGGRR, and alpha 00 means solid)
function assColour(hex, opacity = 1) {
  const [r, g, b] = rgb(hex);
  return `&H${alphaByte(opacity)}${byte(b)}${byte(g)}${byte(r)}`;
}

function inlineColour(hex) {
  const [r, g, b] = rgb(hex);
  return `&H${byte(b)}${byte(g)}${byte(r)}&`;
}

function inlineAlpha(opacity) {
  return `&H${alphaByte(opacity)}&`;
}

const rgb = (hex) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
const byte = (value) => value.toString(16).toUpperCase().padStart(2, "0");
const alphaByte = (opacity) => byte(Math.round((1 - Math.min(Math.max(opacity, 0), 1)) * 255));

// Seconds -> "h:mm:ss.cc" (hundredths of a second)
export function assTime(seconds) {
  const hundredths = Math.round(Math.max(0, seconds) * 100);
  const h = Math.floor(hundredths / 360000);
  const m = Math.floor((hundredths % 360000) / 6000);
  const s = Math.floor((hundredths % 6000) / 100);
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(hundredths % 100).padStart(2, "0")}`;
}
