/*
  Hook style presets: the looks of the hook line, the short title shown on top of the video in the first seconds.
  Data only. They are separate from the caption styles, so any hook can be mixed with any caption.

  Every look has the same parts as a caption style (see caption-styles/captionStylePresets.js for the units: sizes are a percent of the
  video height, stroke, shadow and box sizes a percent of the font size), plus:
    topPercent       % from the TOP of the video (the middle of the hook block)
    maxCharsPerLine  where a long hook is broken into lines (see hookText.js wrapHook). A hook never takes more than two lines (see textBlocks.js).
    seconds          how long the hook stays on the screen
  The hook is drawn by text-overlay/paintTextBlock.js, the same code for the preview and the final video.
  The fonts are the free ones in the project's "fonts" folder.
*/
const SECONDS = 3;

export const HOOK_STYLE_PRESETS = [
  {
    id: "yellow-tag",
    name: "Yellow Tag",
    description: "Black bold letters on a bright yellow label. Impossible to miss.",
    font: { family: "Montserrat", weight: 800, uppercase: true, sizePercent: 3 },
    colors: { text: "#000000" },
    stroke: null,
    shadow: null,
    box: { color: "#FFE600", opacity: 1, paddingPercent: 40, radiusPercent: 20 },
    topPercent: 22,
    maxCharsPerLine: 28,
    seconds: SECONDS,
  },
  {
    id: "loud-comic",
    name: "Loud Comic",
    description: "Huge white cartoon letters with a thick black outline and a hard shadow.",
    font: { family: "Luckiest Guy", weight: 400, uppercase: true, sizePercent: 3.6 },
    colors: { text: "#FFFFFF" },
    stroke: { color: "#000000", widthPercent: 14 },
    shadow: { color: "#000000", opacity: 1, offsetPercent: 6, blurPercent: 0 },
    box: null,
    topPercent: 22,
    maxCharsPerLine: 22,
    seconds: SECONDS,
  },
  {
    id: "dark-glass",
    name: "Dark Glass",
    description: "White letters on a see-through dark panel. Calm and easy to read on any video.",
    font: { family: "Poppins", weight: 700, uppercase: false, sizePercent: 3 },
    colors: { text: "#FFFFFF" },
    stroke: null,
    shadow: null,
    box: { color: "#000000", opacity: 0.6, paddingPercent: 50, radiusPercent: 35 },
    topPercent: 22,
    maxCharsPerLine: 32,
    seconds: SECONDS,
  },
  {
    id: "orange-pill",
    name: "Orange Pill",
    description: "White letters on a bright orange rounded label.",
    font: { family: "Inter", weight: 800, uppercase: false, sizePercent: 3 },
    colors: { text: "#FFFFFF" },
    stroke: null,
    shadow: null,
    box: { color: "#FF5A1F", opacity: 1, paddingPercent: 40, radiusPercent: 50 },
    topPercent: 22,
    maxCharsPerLine: 30,
    seconds: SECONDS,
  },
  {
    id: "soft-shadow",
    name: "Soft Shadow",
    description: "Clean white letters with a soft shadow and no box. Quiet and modern.",
    font: { family: "Lato", weight: 700, uppercase: false, sizePercent: 3 },
    colors: { text: "#FFFFFF" },
    stroke: null,
    shadow: { color: "#000000", opacity: 0.75, offsetPercent: 6, blurPercent: 30 },
    box: null,
    topPercent: 22,
    maxCharsPerLine: 36,
    seconds: SECONDS,
  },
  {
    id: "impact-stack",
    name: "Impact Stack",
    description: "Tall, heavy capitals stacked in a few lines, white with a black outline. Looks like a movie poster.",
    font: { family: "Anton", weight: 400, uppercase: true, sizePercent: 4 },
    colors: { text: "#FFFFFF" },
    stroke: { color: "#000000", widthPercent: 10 },
    shadow: { color: "#000000", opacity: 0.8, offsetPercent: 5, blurPercent: 0 },
    box: null,
    topPercent: 22,
    maxCharsPerLine: 24,
    seconds: SECONDS,
  },
  {
    id: "neon-sign",
    name: "Neon Sign",
    description: "Bright cyan letters with a glow, like a sign in a window.",
    font: { family: "Righteous", weight: 400, uppercase: true, sizePercent: 3.2 },
    colors: { text: "#00F0FF" },
    stroke: { color: "#06203A", widthPercent: 8 },
    shadow: { color: "#00E5FF", opacity: 1, offsetPercent: 0, blurPercent: 60 },
    box: null,
    topPercent: 22,
    maxCharsPerLine: 26,
    seconds: SECONDS,
  },
  {
    id: "white-card",
    name: "White Card",
    description: "Black letters on a clean white card, like a title card. Sharp on any background.",
    font: { family: "Archivo Black", weight: 400, uppercase: false, sizePercent: 2.9 },
    colors: { text: "#111111" },
    stroke: null,
    shadow: { color: "#000000", opacity: 0.35, offsetPercent: 8, blurPercent: 30 },
    box: { color: "#FFFFFF", opacity: 1, paddingPercent: 45, radiusPercent: 25 },
    topPercent: 22,
    maxCharsPerLine: 30,
    seconds: SECONDS,
  },
  {
    id: "red-alert",
    name: "Red Alert",
    description: "Tall white capitals on a red banner. Makes the hook feel like breaking news.",
    font: { family: "Bebas Neue", weight: 400, uppercase: true, sizePercent: 3.8 },
    colors: { text: "#FFFFFF" },
    stroke: null,
    shadow: null,
    box: { color: "#E5252A", opacity: 1, paddingPercent: 35, radiusPercent: 8 },
    topPercent: 22,
    maxCharsPerLine: 32,
    seconds: SECONDS,
  },
  {
    id: "gold-serif",
    name: "Gold Serif",
    description: "Elegant serif letters in gold with a soft shadow. Feels premium.",
    font: { family: "Abril Fatface", weight: 400, uppercase: false, sizePercent: 3.3 },
    colors: { text: "#FFD27A" },
    stroke: null,
    shadow: { color: "#000000", opacity: 0.8, offsetPercent: 6, blurPercent: 30 },
    box: null,
    topPercent: 22,
    maxCharsPerLine: 30,
    seconds: SECONDS,
  },
];

export const DEFAULT_HOOK_STYLE = "yellow-tag";

// The pick "no hook": the short is made without a hook line on top.
export const HOOK_OFF = "off";

// Before the hook looks had their own list, the hook used the look of the caption style with the same name. Videos saved
// back then still say "word-pop" and the like, so those old ids are turned into the matching look instead of being refused.
const OLD_IDS = {
  "bold-highlight": "yellow-tag",
  "word-pop": "loud-comic",
  karaoke: "dark-glass",
  "highlight-box": "orange-pill",
  "clean-minimal": "soft-shadow",
};

// The id of a hook look, turning an old id into its new one. Gives back the id unchanged when it is not an old one.
export const currentHookStyleId = (id) => OLD_IDS[id] ?? id;

export const hookPresetOf = (id) => HOOK_STYLE_PRESETS.find((preset) => preset.id === currentHookStyleId(id)) ?? null;

// Is this a hook pick that exists: "off" (no hook) or one of the looks (an old id counts too).
export const isHookPick = (id) => id === HOOK_OFF || hookPresetOf(id) !== null;

/*
  Where the hook sits on the cover page: the middle of the hook block, as a % from the top of the video.
  The cover code moves it away from the speaker's face when they would overlap (see coverPlacement.js).
*/
export const HOOK_POSITIONS = [
  { id: "top", name: "Top", topPercent: 13 },
  { id: "middle", name: "Middle", topPercent: 46 },
  { id: "bottom", name: "Bottom", topPercent: 70 },
];
export const DEFAULT_HOOK_POSITION = "middle";
export const isHookPosition = (id) => HOOK_POSITIONS.some((position) => position.id === id);
export const hookPositionPercent = (id) => (HOOK_POSITIONS.find((position) => position.id === id) ?? HOOK_POSITIONS[0]).topPercent;
