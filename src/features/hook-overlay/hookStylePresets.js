/*
  Hook style presets: the looks of the hook line, the big title on the cover page of a short.
  Data only. They are separate from the caption styles, so any hook can be mixed with any caption.

  Every look has a font, colours, and optionally a stroke (outline), a shadow and a box behind the text (see text-overlay/paintTextBlock.js).
  Sizes of the stroke, shadow and box are percentages of the font size.
    sizePercent      the BIGGEST the letters get, as a % of the video height. A long hook, or little room next to the face, makes them smaller.
    lineHeight       the distance from line to line, times the font size
    accent           the colour of the key line (the second line, numbers, or the last word of a one-line hook); null for one colour.
                     `glow` adds a glow of that colour around those words.
    lineColors       instead of one key line, each line takes the next of these colours
    titleCase        Every Word Starts With A Capital
    tilt             degrees the whole block is turned (minus = rising to the right)
    topPercent       where the middle of the block is when there is no face to avoid (the hook overlay on a plain clip)
    seconds          how long the hook stays on the screen
  The hook is drawn by text-overlay/paintTextBlock.js, the same code for the preview and the final video.
  The fonts are the free ones in the project's "fonts" folder.
*/
const SECONDS = 3;
const TOP_PERCENT = 22;
const BLACK = "#000000";
const hardShadow = (offsetPercent) => ({ color: BLACK, opacity: 1, offsetPercent, blurPercent: 0 });

const LOOKS = [
  {
    id: "yellow-pop",
    name: "Yellow Pop",
    description: "Huge white capitals with the key line in yellow, a black outline and a hard shadow.",
    font: { family: "Anton", weight: 400, uppercase: true, sizePercent: 8.2 },
    lineHeight: 1.16,
    colors: { text: "#FFFFFF" },
    accent: { color: "#FFE500" },
    stroke: { color: BLACK, widthPercent: 9 },
    shadow: hardShadow(8),
    box: null,
  },
  {
    id: "red-alert",
    name: "Red Highlight",
    description: "Huge white capitals with a red box behind the key line.",
    font: { family: "Anton", weight: 400, uppercase: true, sizePercent: 7.8 },
    lineHeight: 1.32,
    colors: { text: "#FFFFFF" },
    accent: { color: "#FFFFFF" },
    stroke: { color: BLACK, widthPercent: 8 },
    shadow: hardShadow(7),
    box: { color: "#E11D24", opacity: 1, paddingPercent: 24, radiusPercent: 8, accentOnly: true }, // no outline on the boxed words
  },
  {
    id: "loud-comic",
    name: "Loud Comic",
    description: "Tilted comic-book letters, a new colour on every line.",
    font: { family: "Bangers", weight: 400, uppercase: true, sizePercent: 8 },
    lineHeight: 1.14,
    colors: { text: "#FFFFFF" },
    accent: { color: "#FFE500" },
    lineColors: ["#FFFFFF", "#FFE500", "#4ADE3A"],
    tilt: -4,
    stroke: { color: BLACK, widthPercent: 12 },
    shadow: hardShadow(9),
    box: null,
  },
  {
    id: "impact-stack",
    name: "Big White",
    description: "The biggest letters: tall white capitals with a soft dark shadow, like a magazine cover.",
    font: { family: "Anton", weight: 400, uppercase: true, sizePercent: 9.2 },
    lineHeight: 1.15,
    colors: { text: "#FFFFFF" },
    accent: null,
    stroke: { color: BLACK, widthPercent: 3 },
    shadow: { color: BLACK, opacity: 0.7, offsetPercent: 4, blurPercent: 22 },
    box: null,
  },
  {
    id: "neon-sign",
    name: "Blue Glow",
    description: "Heavy white capitals with the key line glowing blue.",
    font: { family: "Archivo Black", weight: 400, uppercase: true, sizePercent: 6 },
    lineHeight: 1.22,
    colors: { text: "#FFFFFF" },
    accent: { color: "#27C4FF", glow: true },
    stroke: { color: "#04121F", widthPercent: 8 },
    shadow: { color: BLACK, opacity: 0.85, offsetPercent: 3, blurPercent: 30 },
    box: null,
  },
  {
    id: "soft-shadow",
    name: "Clean Bold",
    description: "Large clean white letters with a thin outline. Calm, and easy to read anywhere.",
    font: { family: "Poppins", weight: 700, uppercase: false, sizePercent: 6.2 },
    titleCase: true,
    lineHeight: 1.2,
    colors: { text: "#FFFFFF" },
    accent: null,
    stroke: { color: BLACK, widthPercent: 9 },
    shadow: { color: BLACK, opacity: 0.65, offsetPercent: 6, blurPercent: 18 },
    box: null,
  },
  {
    id: "white-card",
    name: "White Card",
    description: "Heavy black serif letters on white strips, like a newspaper headline.",
    font: { family: "Abril Fatface", weight: 400, uppercase: false, sizePercent: 6.2 },
    titleCase: true,
    lineHeight: 1.3,
    colors: { text: "#111111" },
    accent: null,
    stroke: null,
    shadow: null,
    box: { color: "#FFFFFF", opacity: 0.96, paddingPercent: 24, radiusPercent: 8 },
  },
  {
    id: "yellow-tag",
    name: "Yellow Tag",
    description: "Big black capitals on bright yellow strips. Impossible to miss.",
    font: { family: "Anton", weight: 400, uppercase: true, sizePercent: 7 },
    lineHeight: 1.3,
    colors: { text: "#0A0A0A" },
    accent: null,
    stroke: null,
    shadow: null,
    box: { color: "#FFE500", opacity: 1, paddingPercent: 20, radiusPercent: 8 },
  },
];

export const HOOK_STYLE_PRESETS = LOOKS.map((look) => ({ ...look, topPercent: TOP_PERCENT, seconds: SECONDS }));

export const DEFAULT_HOOK_STYLE = "yellow-pop";

// The pick "no hook": the short is made without a hook line on top.
export const HOOK_OFF = "off";

// Ids of looks that are gone (and the caption-style names the hook used before it had its own list). Videos saved back then
// still say them, so they are turned into the nearest look instead of being refused.
const OLD_IDS = {
  "bold-highlight": "yellow-tag",
  "word-pop": "loud-comic",
  karaoke: "soft-shadow",
  "highlight-box": "red-alert",
  "clean-minimal": "soft-shadow",
  "dark-glass": "soft-shadow",
  "orange-pill": "red-alert",
  "gold-serif": "white-card",
};

// The id of a hook look, turning an old id into its new one. Gives back the id unchanged when it is not an old one.
export const currentHookStyleId = (id) => OLD_IDS[id] ?? id;

export const hookPresetOf = (id) => HOOK_STYLE_PRESETS.find((preset) => preset.id === currentHookStyleId(id)) ?? null;

// Is this a hook pick that exists: "off" (no hook) or one of the looks (an old id counts too).
export const isHookPick = (id) => id === HOOK_OFF || hookPresetOf(id) !== null;

/*
  Where the user would like the hook on the cover page. It never covers a face, so it lands in the free space nearest to this
  (see coverPlacement.js).
*/
export const HOOK_POSITIONS = [
  { id: "top", name: "Top" },
  { id: "middle", name: "Middle" },
  { id: "bottom", name: "Bottom" },
];
export const DEFAULT_HOOK_POSITION = "middle";
export const isHookPosition = (id) => HOOK_POSITIONS.some((position) => position.id === id);
