/*
  The home page's caption examples, drawn from the very presets the shorts are made with (captionStylePresets.js), so the two
  cannot drift apart. The page keeps its own, bigger, text sizes: everything else in a preset is a share of the font size.
*/
import { captionFonts } from '@/components/caption-styles/captionFonts';
import { withOpacity } from '@/components/caption-styles/captionPreview';
import { CAPTION_STYLE_PRESETS } from '@/features/caption-styles/captionStylePresets';
import { POP_SCALE } from '@/features/text-overlay/captionTimeline';

export const captionStyle = (id) => CAPTION_STYLE_PRESETS.find((preset) => preset.id === id);

// The weight the shorts really have: the app ships each of these fonts in one weight, Bold at most (the fonts folder).
const weightOf = (font) => Math.min(font.weight, 700);

const familyOf = ({ family }) => captionFonts[family].style.fontFamily;

// The CSS of a caption's text. Outline and shadow are in em, so they grow with the text.
export function captionCss({ font, colors, stroke, shadow }) {
  const em = (percent) => `${percent / 100}em`;
  return {
    fontFamily: familyOf(font),
    fontWeight: weightOf(font),
    textTransform: font.uppercase ? 'uppercase' : 'none',
    color: colors.text,
    WebkitTextStroke: stroke ? `${em(2 * stroke.widthPercent)} ${stroke.color}` : '0', // centred on the edge: the fill covers half
    paintOrder: 'stroke fill',
    textShadow: shadow ? `${em(shadow.offsetPercent)} ${em(shadow.offsetPercent)} ${em(shadow.blurPercent)} ${withOpacity(shadow.color, shadow.opacity)}` : 'none',
  };
}

// The box behind the whole caption, for the styles that have one.
export function captionBoxCss({ box }) {
  if (!box) return undefined;
  return {
    background: withOpacity(box.color, box.opacity),
    padding: `${box.paddingPercent / 200}em ${box.paddingPercent / 100}em`,
    borderRadius: `${box.radiusPercent / 100}em`,
    boxDecorationBreak: 'clone',
    WebkitBoxDecorationBreak: 'clone',
  };
}

// The words of a caption and how each looks on this beat of the page's clock: the word being said moves along the line.
export function spoken(text, { colors, highlight }, beat) {
  const words = text.split(' ');
  const now = beat % (words.length + 2);
  const pop = POP_SCALE[highlight.animation];
  return words.map((t, j) => {
    const on = j === now;
    return {
      t,
      style: {
        display: 'inline-block',
        color: on ? colors.highlight : colors.text,
        opacity: on || highlight.mode !== 'spoken-word-bright' ? 1 : highlight.fadedOpacity,
        animation: on && pop ? 'ls-pop .11s ease-out' : 'none',
        '--pop': pop,
      },
    };
  });
}

// The same style (of a caption or of a headline) for a canvas, which needs the font by the name it has on this page.
export const canvasLook = (preset) => ({
  ...preset,
  font: { ...preset.font, canvas: (size) => `${weightOf(preset.font)} ${size}px ${familyOf(preset.font)}` },
});
