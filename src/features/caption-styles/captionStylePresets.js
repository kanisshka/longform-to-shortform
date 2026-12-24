/*
  Caption style presets: a STATIC TEMPLATE (data only).

  Status: the word-by-word captions of the final short use these presets (features/captions and features/text-overlay: the
  preset is drawn as pictures that FFmpeg lays over the video). The looks of the hook line (the title in the first seconds) are
  a separate list: see hook-overlay/hookStylePresets.js. The /caption-styles page only shows the presets as pictures.
  Not drawn exactly as described yet: "key-word" (only the most important word) is drawn as "spoken-word": the word being
  said gets the highlight colour. "spoken-word-box" draws a box round the spoken word only when the style has a `wordBox`
  (Blue Box). Highlight Box has no \`wordBox\` on purpose: its box is behind the whole line, and the spoken word only changes colour.

  Where the styles come from
  Five of them (Crisp White, Tall White, Blue Box, White Box, Soft Shadow) are our own, made to be read easily without being big.
  Of the others, the first five are the caption looks that came up again and again when I searched what creators use on
  TikTok, Instagram Reels and YouTube Shorts today (OpusClip, Submagic, CapCut, Kapwing and
  BlitzCut write-ups). The next five (Neon Glow, Comic Burst, Marker, Retro 3D, Elegant) are our own looks in the spirit of
  the text styles of the phone editing apps (Meta's Edits, CapCut). The sizes and positions are good starting points taken from those blogs.
  They are not official platform rules, and the blogs disagree a little, so check the final look
  in each app's own preview before trusting any number.

  Units (so one preset fits a video of any size):
    sizePercent      % of the video HEIGHT        (3.8 on a 1080x1920 video is about 73 px)
    topPercent       % from the TOP of the video  (the middle of the caption block)
    maxWidthPercent  % of the video WIDTH         (the longest a line may be)
    widthPercent, paddingPercent, radiusPercent, offsetPercent, blurPercent
                     % of the FONT SIZE           (outline thickness, box padding and corners, shadow)
    opacity          0 = invisible, 1 = solid

  Allowed words
    highlight.mode
      "key-word"            only the most important word of each line is coloured
      "spoken-word"         the word being said right now is coloured, and it moves along the line
      "spoken-word-box"     the word being said right now gets its own coloured box
      "spoken-word-bright"  every word is faded except the one being said
    highlight.animation
      "none"     the highlight just switches on
      "pop"      the highlighted word grows a little, then settles
      "bounce"   the highlighted word jumps up a little, then settles

  Fonts
  All the fonts are free on Google Fonts (open licences, fine for commercial use). When this is
  made to work, the font files must ship with the app, because FFmpeg draws text from a font file
  (the font files are in the project's "fonts" folder).
*/

// The parts of the picture the apps cover with their own buttons and text. Rough numbers.
export const CAPTION_SAFE_ZONE = {
  bottomPercent: 20, // username, description, like and comment buttons
  sidePercent: 11, // the button column on the right (TikTok, Reels); kept the same on the left
};

// Where the captions sit, the same for every style: the middle of the caption block, % down from the top of the video.
// The previews and the real shorts both read it, so they always match. The apps cover the bottom 20% (CAPTION_SAFE_ZONE) with
// their own buttons and text, so going lower than this starts to run into them.
export const CAPTION_TOP_PERCENT = 82;

export const CAPTION_STYLE_PRESETS = [
  {
    id: "bold-highlight",
    name: "Bold Highlight",
    inspiredBy: "The Alex Hormozi look, the most copied caption style",
    description: "Big heavy capital letters, white with a thick black outline. One key word in each line is coloured.",
    bestFor: "Talks, advice, business and education clips",

    font: { family: "Montserrat", weight: 800, uppercase: true, sizePercent: 3.8 },
    colors: { text: "#FFFFFF", highlight: "#FFE600", otherHighlights: ["#00E676", "#FF5A1F", "#FF3B30"] },
    stroke: { color: "#000000", widthPercent: 10 },
    shadow: null,
    box: null,
    highlight: { mode: "key-word", animation: "pop" },

    position: { topPercent: CAPTION_TOP_PERCENT, horizontal: "center", maxWidthPercent: 78 },
    lines: { wordsPerLine: 3, maxLines: 2 },

  },

  {
    id: "crisp-white",
    name: "Crisp White",
    inspiredBy: "Plain heavy white captions with a clean edge",
    description: "Heavy white letters with a black edge and a small shadow. The word being said turns light blue.",
    bestFor: "Any video; easy to read on light and dark pictures",

    font: { family: "Archivo Black", weight: 400, uppercase: false, sizePercent: 3 },
    colors: { text: "#FFFFFF", highlight: "#6FD8FF", otherHighlights: [] },
    stroke: { color: "#000000", widthPercent: 10 },
    shadow: { color: "#000000", opacity: 0.7, offsetPercent: 7, blurPercent: 18 },
    box: null,
    highlight: { mode: "spoken-word", animation: "none" },

    position: { topPercent: CAPTION_TOP_PERCENT, horizontal: "center", maxWidthPercent: 78 },
    lines: { wordsPerLine: 4, maxLines: 2 },
  },

  {
    id: "tall-white",
    name: "Tall White",
    inspiredBy: "The tall narrow capitals of news and sports edits",
    description: "Tall, narrow white capitals with a black edge. Easy to read without taking much width. The word being said turns yellow.",
    bestFor: "Talks, news and sport clips",

    font: { family: "Anton", weight: 400, uppercase: true, sizePercent: 4, charWidth: 0.5 }, // tall, narrow letters: more of them fit on a line
    colors: { text: "#FFFFFF", highlight: "#FFE600", otherHighlights: [] },
    stroke: { color: "#000000", widthPercent: 10 },
    shadow: { color: "#000000", opacity: 1, offsetPercent: 6, blurPercent: 0 },
    box: null,
    highlight: { mode: "spoken-word", animation: "none" },

    position: { topPercent: CAPTION_TOP_PERCENT, horizontal: "center", maxWidthPercent: 78 },
    lines: { wordsPerLine: 4, maxLines: 1 },
  },

  {
    id: "blue-box",
    name: "Blue Box",
    inspiredBy: "The boxed-word captions of popular creator videos",
    description: "White capitals with a black edge. The word being said sits in a solid blue box.",
    bestFor: "Advice, business and explainer clips",

    font: { family: "Montserrat", weight: 800, uppercase: true, sizePercent: 3.2 },
    colors: { text: "#FFFFFF", highlight: "#FFFFFF", otherHighlights: [] },
    stroke: { color: "#000000", widthPercent: 8 },
    shadow: null,
    box: null,
    wordBox: { color: "#1D5BFF", paddingPercent: 10, radiusPercent: 20 },
    highlight: { mode: "spoken-word-box", animation: "none" },

    position: { topPercent: CAPTION_TOP_PERCENT, horizontal: "center", maxWidthPercent: 78 },
    lines: { wordsPerLine: 3, maxLines: 2 },
  },

  {
    id: "white-box",
    name: "White Box",
    inspiredBy: "Caption cards of interview and podcast pages",
    description: "Black letters on a solid white box. The word being said turns red.",
    bestFor: "Interviews and podcasts, and very busy pictures",

    font: { family: "Poppins", weight: 700, uppercase: false, sizePercent: 3 },
    colors: { text: "#111111", highlight: "#E5002B", otherHighlights: [] },
    stroke: null,
    shadow: null,
    box: { color: "#FFFFFF", opacity: 1, paddingPercent: 32, radiusPercent: 28 },
    highlight: { mode: "spoken-word", animation: "none" },

    position: { topPercent: CAPTION_TOP_PERCENT, horizontal: "center", maxWidthPercent: 78 },
    lines: { wordsPerLine: 4, maxLines: 2 },
  },

  {
    id: "soft-shadow",
    name: "Soft Shadow",
    inspiredBy: "Film subtitles with a dark glow instead of an edge",
    description: "White letters with a soft dark shadow all round, and no hard edge. The word being said turns soft yellow.",
    bestFor: "Calm, travel, lifestyle and story clips",

    font: { family: "Montserrat", weight: 800, uppercase: false, sizePercent: 3.2 },
    colors: { text: "#FFFFFF", highlight: "#FFE27A", otherHighlights: [] },
    stroke: null,
    shadow: { color: "#000000", opacity: 1, offsetPercent: 2, blurPercent: 30, passes: 4 },
    box: null,
    highlight: { mode: "spoken-word", animation: "none" },

    position: { topPercent: CAPTION_TOP_PERCENT, horizontal: "center", maxWidthPercent: 78 },
    lines: { wordsPerLine: 4, maxLines: 2 },
  },

  {
    id: "word-pop",
    name: "Word Pop",
    inspiredBy: "The 'Beast' template look (big, loud, comic-style)",
    description: "One to three huge chunky words at a time in the middle of the screen. Every new word pops in.",
    bestFor: "Fast, loud entertainment and story-time clips",

    font: { family: "Luckiest Guy", weight: 400, uppercase: true, sizePercent: 4.6 },
    colors: { text: "#FFFFFF", highlight: "#22E55E", otherHighlights: ["#FFE600", "#FF3B30"] },
    stroke: { color: "#000000", widthPercent: 14 },
    shadow: { color: "#000000", opacity: 1, offsetPercent: 6, blurPercent: 0 },
    box: null,
    highlight: { mode: "spoken-word", animation: "bounce" },

    position: { topPercent: CAPTION_TOP_PERCENT, horizontal: "center", maxWidthPercent: 78 },
    lines: { wordsPerLine: 2, maxLines: 1 },

  },

  {
    id: "karaoke",
    name: "Karaoke",
    inspiredBy: "Word-by-word colour captions, a staple on TikTok and Reels",
    description: "Bold text in normal letters. The word being said turns yellow and the colour moves along the line as the person speaks.",
    bestFor: "Almost anything; the safe all-round pick",

    font: { family: "Poppins", weight: 700, uppercase: false, sizePercent: 3.4 },
    colors: { text: "#FFFFFF", highlight: "#FFD60A", otherHighlights: ["#00E676", "#FF2D87"] },
    stroke: { color: "#000000", widthPercent: 10 },
    shadow: null,
    box: null,
    highlight: { mode: "spoken-word", animation: "none" },

    position: { topPercent: CAPTION_TOP_PERCENT, horizontal: "center", maxWidthPercent: 78 },
    lines: { wordsPerLine: 4, maxLines: 2 },

  },

  {
    id: "highlight-box",
    name: "Highlight Box",
    inspiredBy: "The 'text in a box' captions that CapCut and Kapwing offer",
    description: "White text on a dark box. The word being said turns orange. Easy to read on any busy video.",
    bestFor: "Interviews, tutorials and explainers",

    font: { family: "Inter", weight: 800, uppercase: false, sizePercent: 3.2 },
    colors: { text: "#FFFFFF", highlight: "#FF5A1F", otherHighlights: ["#FFD60A", "#2979FF"] },
    stroke: null,
    shadow: null,
    box: { color: "#000000", opacity: 0.65, paddingPercent: 35, radiusPercent: 30 },
    highlight: { mode: "spoken-word-box", animation: "none" },

    position: { topPercent: CAPTION_TOP_PERCENT, horizontal: "center", maxWidthPercent: 78 },
    lines: { wordsPerLine: 4, maxLines: 2 },

  },

  {
    id: "clean-minimal",
    name: "Clean Minimal",
    inspiredBy: "The calm 'minimal clean' look that is replacing the loud styles",
    description: "Smaller, calm text with a soft shadow and no outline. The word being said is bright, the others are slightly faded.",
    bestFor: "Calm, premium, lifestyle and educational clips",

    font: { family: "Lato", weight: 700, uppercase: false, sizePercent: 2.6 },
    colors: { text: "#FFFFFF", highlight: "#FFFFFF", otherHighlights: [] },
    stroke: null,
    shadow: { color: "#000000", opacity: 0.6, offsetPercent: 6, blurPercent: 25 },
    box: null,
    highlight: { mode: "spoken-word-bright", animation: "none", fadedOpacity: 0.6 },

    position: { topPercent: CAPTION_TOP_PERCENT, horizontal: "center", maxWidthPercent: 78 },
    lines: { wordsPerLine: 6, maxLines: 2 },

  },

  {
    id: "neon-glow",
    name: "Neon Glow",
    inspiredBy: "Glowing sign letters, popular on music and night-life clips",
    description: "Bright white letters with a cyan glow. The word being said turns neon cyan. Stands out on dark video.",
    bestFor: "Music, gaming, tech and night-time clips",

    font: { family: "Righteous", weight: 400, uppercase: true, sizePercent: 3.4 },
    colors: { text: "#FFFFFF", highlight: "#00F0FF", otherHighlights: ["#FF2DF1", "#B6FF00"] },
    stroke: { color: "#06203A", widthPercent: 8 },
    shadow: { color: "#00E5FF", opacity: 1, offsetPercent: 0, blurPercent: 60 },
    box: null,
    highlight: { mode: "spoken-word", animation: "pop" },

    position: { topPercent: CAPTION_TOP_PERCENT, horizontal: "center", maxWidthPercent: 78 },
    lines: { wordsPerLine: 3, maxLines: 2 },
  },

  {
    id: "comic-burst",
    name: "Comic Burst",
    inspiredBy: "Comic-book speech lettering",
    description: "Yellow comic letters with a thick black outline and a hard shadow. The word being said turns hot pink and jumps.",
    bestFor: "Funny, reaction and story-time clips",

    font: { family: "Bangers", weight: 400, uppercase: true, sizePercent: 4.4 },
    colors: { text: "#FFE600", highlight: "#FF3D71", otherHighlights: ["#FFFFFF", "#22E55E"] },
    stroke: { color: "#000000", widthPercent: 14 },
    shadow: { color: "#000000", opacity: 1, offsetPercent: 6, blurPercent: 0 },
    box: null,
    highlight: { mode: "spoken-word", animation: "bounce" },

    position: { topPercent: CAPTION_TOP_PERCENT, horizontal: "center", maxWidthPercent: 78 },
    lines: { wordsPerLine: 3, maxLines: 1 },
  },

  {
    id: "marker",
    name: "Marker",
    inspiredBy: "Hand-written marker notes",
    description: "Thick hand-drawn letters, white with a black outline. The key word of each line turns bright yellow.",
    bestFor: "Personal, creative and how-to clips",

    font: { family: "Permanent Marker", weight: 400, uppercase: false, sizePercent: 3.4 },
    colors: { text: "#FFFFFF", highlight: "#FFEB3B", otherHighlights: ["#FF8A00", "#7CFF6B"] },
    stroke: { color: "#000000", widthPercent: 12 },
    shadow: null,
    box: null,
    highlight: { mode: "key-word", animation: "pop" },

    position: { topPercent: CAPTION_TOP_PERCENT, horizontal: "center", maxWidthPercent: 78 },
    lines: { wordsPerLine: 3, maxLines: 2 },
  },

  {
    id: "retro-3d",
    name: "Retro 3D",
    inspiredBy: "80s block lettering with a solid pink shadow",
    description: "Chunky block letters with a black outline and a solid pink 3D shadow. The word being said turns gold.",
    bestFor: "Lifestyle, music and fun, colourful clips",

    font: { family: "Bungee", weight: 400, uppercase: true, sizePercent: 3.2 },
    colors: { text: "#FFFFFF", highlight: "#FFD60A", otherHighlights: ["#00F0FF", "#B6FF00"] },
    stroke: { color: "#000000", widthPercent: 6 },
    shadow: { color: "#FF2D87", opacity: 1, offsetPercent: 9, blurPercent: 0 },
    box: null,
    highlight: { mode: "spoken-word", animation: "pop" },

    position: { topPercent: CAPTION_TOP_PERCENT, horizontal: "center", maxWidthPercent: 78 },
    lines: { wordsPerLine: 3, maxLines: 2 },
  },

  {
    id: "elegant-serif",
    name: "Elegant",
    inspiredBy: "Magazine-style serif titles",
    description: "Refined serif letters with a soft shadow. The word being said glows gold while the others stay a little faded.",
    bestFor: "Premium, travel, fashion and storytelling clips",

    font: { family: "Abril Fatface", weight: 400, uppercase: false, sizePercent: 3.4 },
    colors: { text: "#FFFFFF", highlight: "#FFD27A", otherHighlights: [] },
    stroke: null,
    shadow: { color: "#000000", opacity: 0.75, offsetPercent: 5, blurPercent: 30 },
    box: null,
    highlight: { mode: "spoken-word-bright", animation: "none", fadedOpacity: 0.6 },

    position: { topPercent: CAPTION_TOP_PERCENT, horizontal: "center", maxWidthPercent: 78 },
    lines: { wordsPerLine: 4, maxLines: 2 },
  },
];

/*
  Where the captions sit: the user picks top, middle or bottom (bottom is the default and the place every style was made for).
  `topPercent` is the middle of the caption block, as a % from the top of the video.
*/
export const CAPTION_POSITIONS = [
  { id: "top", name: "Top", topPercent: 16 },
  { id: "middle", name: "Middle", topPercent: 50 },
  { id: "bottom", name: "Bottom", topPercent: CAPTION_TOP_PERCENT },
];
export const DEFAULT_CAPTION_POSITION = "bottom";
export const isCaptionPosition = (id) => CAPTION_POSITIONS.some((position) => position.id === id);

// The same style, placed where the user wants it.
export function withCaptionPosition(preset, positionId) {
  const place = CAPTION_POSITIONS.find((position) => position.id === positionId) ?? CAPTION_POSITIONS.at(-1);
  return { ...preset, position: { ...preset.position, topPercent: place.topPercent } };
}
