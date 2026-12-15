/*
  The stages of making a final short, in order: the vertical video that follows the speaker, with the hook on top.
  The page imports this file, so it must not import anything server-only.
*/
export const FINAL_STAGES = [
  { key: "cutting", label: "Cutting the clip" },
  { key: "detecting", label: "Finding the speaker" },
  { key: "rendering", label: "Making the vertical video" },
  { key: "captioning", label: "Adding captions" },
  { key: "writing", label: "Writing hooks" },
  { key: "overlaying", label: "Adding the hook to the video" },
];
