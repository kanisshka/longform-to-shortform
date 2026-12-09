/*
  The stages of making a vertical video, in order. Same idea as hookStages.js:
  the server saves the current stage and the page shows its label.
  The page imports this file, so it must not import anything server-only.
*/
export const REFRAME_STAGES = [
  { key: "cutting", label: "Cutting the clip" },
  { key: "detecting", label: "Finding the speaker" },
  { key: "rendering", label: "Making the vertical video" },
];
