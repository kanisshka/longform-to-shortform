/*
  The stages of making a final short, in order: the vertical video that follows the speaker, with the hook on top.
  The page imports this file, so it must not import anything server-only.

  `share` is how much of the whole short a stage is (they add up to 100), and `seconds` roughly how long it takes. Only the
  percentage on a tile uses these (see ShortPercent.js): the server says which stage it is in, not how far inside it.
*/
export const FINAL_STAGES = [
  { key: "cutting", label: "Cutting the clip", share: 15, seconds: 6 },
  { key: "detecting", label: "Finding the speaker", share: 15, seconds: 8 },
  { key: "rendering", label: "Making the vertical video", share: 40, seconds: 18 },
  { key: "captioning", label: "Adding captions", share: 15, seconds: 6 },
  { key: "writing", label: "Writing hooks", share: 3, seconds: 2 },
  { key: "overlaying", label: "Adding the hook to the video", share: 12, seconds: 5 },
];
