/*
  Small helpers that turn one caption style preset (features/caption-styles/captionStylePresets.js)
  into what the preview page needs. They only work on data, so they are easy to test.

  Sizes are drawn in "cqh": 1cqh is 1% of the height of the phone picture (see CaptionStyleCard.module.css).
  That is why a preset's percentages can be used as they are.
*/

// A number as a CSS length in cqh, without long tails like 0.22799999999999998.
function cqh(number) {
  return `${Number(number.toFixed(3))}cqh`;
}

// "#000000" and 0.45 give "#00000073": the same colour, with the opacity written as two more hex digits.
// (The preset colours are 6-digit hex colours.)
export function withOpacity(hex, opacity) {
  const alpha = Math.round(opacity * 255)
    .toString(16)
    .padStart(2, "0");
  return `${hex}${alpha}`;
}

const OUTLINE_COPIES = 16;

/*
  The CSS text-shadow that draws a style's outline and drop shadow.
  CSS has no clean way to outline letters, so the outline is 16 copies of the letters in the outline
  colour, each moved a little in a different direction around a circle. Together they make a ring.
*/
export function makeTextShadow(font, stroke, shadow) {
  const shadows = [];

  if (stroke) {
    const thickness = (font.sizePercent * stroke.widthPercent) / 100;
    for (let copy = 0; copy < OUTLINE_COPIES; copy++) {
      const angle = (copy / OUTLINE_COPIES) * 2 * Math.PI;
      shadows.push(`${cqh(Math.cos(angle) * thickness)} ${cqh(Math.sin(angle) * thickness)} 0 ${stroke.color}`);
    }
  }

  if (shadow) {
    const offset = cqh((font.sizePercent * shadow.offsetPercent) / 100);
    const blur = cqh((font.sizePercent * shadow.blurPercent) / 100);
    shadows.push(`${offset} ${offset} ${blur} ${withOpacity(shadow.color, shadow.opacity)}`);
  }

  return shadows.length > 0 ? shadows.join(", ") : "none";
}

/*
  Which words a caption shows. A caption shows only a few words at a time (words per line x lines).
  This takes the group of words that holds the highlighted word and splits it into lines.
  `layout` is the preset's `lines` ({ wordsPerLine, maxLines }), `highlightedWord` counts from 0 over all the words.
  Gives back the lines, each word as { word, highlighted }.
*/
export function pickCaptionLines(layout, words, highlightedWord) {
  const wordsPerGroup = layout.wordsPerLine * layout.maxLines;
  const firstWord = Math.floor(highlightedWord / wordsPerGroup) * wordsPerGroup;
  const shown = words
    .slice(firstWord, firstWord + wordsPerGroup)
    .map((word, position) => ({ word, highlighted: firstWord + position === highlightedWord }));

  const lines = [];
  for (let start = 0; start < shown.length; start += layout.wordsPerLine) {
    lines.push(shown.slice(start, start + layout.wordsPerLine));
  }
  return lines;
}
