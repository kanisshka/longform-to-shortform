import { assStyleLine, assTime, escapeAss } from "../captions/buildAss.js";
import { wrapHook } from "./hookText.js";

/*
  Hook Overlay: write the subtitle file (.ass) that draws the hook on the first seconds of the video.

  The hook is one Dialogue near the top of the picture. It fades in and out a little. It is written as a subtitle
  (the same way as the captions, see captions/buildAss.js), and that makes every line of a hook centred by itself,
  also when the hook has two or three lines.

  `hookLine` is the "hookLine" part of a caption style preset (captionStylePresets.js): its font, colors, box, position and
  how long it stays. `width` and `height` are the video's size: every size in the preset is a percentage of it.
*/
const FADE_IN_MS = 150;
const FADE_OUT_MS = 250;

export function buildHookAss({ text, hookLine, width, height }) {
  const fontSize = (hookLine.font.sizePercent / 100) * height;
  const shown = hookLine.font.uppercase ? text.toUpperCase() : text;
  const lines = wrapHook(shown, hookLine.maxCharsPerLine).split("\n").map(escapeAss).join("\\N");
  const x = Math.round(width / 2);
  const y = Math.round((hookLine.topPercent / 100) * height);

  return [
    "[Script Info]",
    "ScriptType: v4.00+",
    `PlayResX: ${width}`,
    `PlayResY: ${height}`,
    "WrapStyle: 2", // never wrap by itself: wrapHook chose the lines
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    assStyleLine(hookLine, fontSize),
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    `Dialogue: 0,${assTime(0)},${assTime(hookLine.seconds)},Default,,0,0,0,,{\\an5\\pos(${x},${y})\\fad(${FADE_IN_MS},${FADE_OUT_MS})}${lines}`,
    "",
  ].join("\n");
}
