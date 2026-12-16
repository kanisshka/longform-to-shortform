/*
  Caption style presets: a STATIC TEMPLATE (data only).

  Status: the word-by-word captions of the final short use these presets (features/captions and features/text-overlay: the
  preset is drawn as pictures that FFmpeg lays over the video). The "hookLine" blocks are the looks of the hook line: the user picks one on a clip's card and
  text-overlay/renderTextFrames.js draws it. The /caption-styles page only shows the presets as pictures.
  Not drawn exactly as described yet: "key-word" (only the most important word) and "spoken-word-box" (a box round the
  spoken word) are drawn as "spoken-word": the word being said gets the highlight colour.

  Where the five styles come from
  They are the caption looks that came up again and again when I searched what creators use on
  TikTok, Instagram Reels and YouTube Shorts today (OpusClip, Submagic, CapCut, Kapwing and
  BlitzCut write-ups). The sizes and positions are good starting points taken from those blogs.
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
  All five fonts are free on Google Fonts (open licences, fine for commercial use). When this is
  made to work, the font files must ship with the app, because FFmpeg draws text from a font file
  (the font files are in the project's "fonts" folder).
*/

// The parts of the picture the apps cover with their own buttons and text. Rough numbers.
export const CAPTION_SAFE_ZONE = {
  bottomPercent: 20, // username, description, like and comment buttons
  sidePercent: 11, // the button column on the right (TikTok, Reels); kept the same on the left
};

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

    position: { topPercent: 62, horizontal: "center", maxWidthPercent: 78 },
    lines: { wordsPerLine: 3, maxLines: 2 },

    // The hook line: the short title shown on top of the video for the first seconds.
    hookLine: {
      font: { family: "Montserrat", weight: 800, uppercase: true, sizePercent: 3 },
      colors: { text: "#000000" },
      stroke: null,
      shadow: null,
      box: { color: "#FFE600", opacity: 1, paddingPercent: 40, radiusPercent: 20 },
      topPercent: 10,
      maxCharsPerLine: 18,
      seconds: 3,
    },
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

    position: { topPercent: 50, horizontal: "center", maxWidthPercent: 78 },
    lines: { wordsPerLine: 2, maxLines: 1 },

    hookLine: {
      font: { family: "Luckiest Guy", weight: 400, uppercase: true, sizePercent: 3.6 },
      colors: { text: "#FFFFFF" },
      stroke: { color: "#000000", widthPercent: 14 },
      shadow: { color: "#000000", opacity: 1, offsetPercent: 6, blurPercent: 0 },
      box: null,
      topPercent: 11,
      maxCharsPerLine: 16,
      seconds: 3,
    },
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

    position: { topPercent: 64, horizontal: "center", maxWidthPercent: 78 },
    lines: { wordsPerLine: 4, maxLines: 2 },

    hookLine: {
      font: { family: "Poppins", weight: 700, uppercase: false, sizePercent: 3 },
      colors: { text: "#FFFFFF" },
      stroke: { color: "#000000", widthPercent: 8 },
      shadow: null,
      box: { color: "#000000", opacity: 0.45, paddingPercent: 50, radiusPercent: 0 }, // like today's hook overlay
      topPercent: 10,
      maxCharsPerLine: 24,
      seconds: 3,
    },
  },

  {
    id: "highlight-box",
    name: "Highlight Box",
    inspiredBy: "The 'text in a box' captions that CapCut and Kapwing offer",
    description: "White text on a dark box. The word being said gets its own bright box. Easy to read on any busy video.",
    bestFor: "Interviews, tutorials and explainers",

    font: { family: "Inter", weight: 800, uppercase: false, sizePercent: 3.2 },
    colors: { text: "#FFFFFF", highlight: "#FF5A1F", otherHighlights: ["#FFD60A", "#2979FF"] },
    stroke: null,
    shadow: null,
    box: { color: "#000000", opacity: 0.65, paddingPercent: 35, radiusPercent: 30 },
    highlight: { mode: "spoken-word-box", animation: "none" },

    position: { topPercent: 66, horizontal: "center", maxWidthPercent: 78 },
    lines: { wordsPerLine: 4, maxLines: 2 },

    hookLine: {
      font: { family: "Inter", weight: 800, uppercase: false, sizePercent: 3 },
      colors: { text: "#FFFFFF" },
      stroke: null,
      shadow: null,
      box: { color: "#FF5A1F", opacity: 1, paddingPercent: 40, radiusPercent: 30 },
      topPercent: 10,
      maxCharsPerLine: 24,
      seconds: 3,
    },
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

    position: { topPercent: 70, horizontal: "center", maxWidthPercent: 78 },
    lines: { wordsPerLine: 6, maxLines: 2 },

    hookLine: {
      font: { family: "Lato", weight: 700, uppercase: false, sizePercent: 2.8 },
      colors: { text: "#FFFFFF" },
      stroke: null,
      shadow: { color: "#000000", opacity: 0.6, offsetPercent: 6, blurPercent: 25 },
      box: null,
      topPercent: 9,
      maxCharsPerLine: 28,
      seconds: 3,
    },
  },
];
