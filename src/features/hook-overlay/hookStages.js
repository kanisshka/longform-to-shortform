/*
  The stages of making a clip with a hook, in order. Same idea as stages.js in clip detection:
  the server saves the current stage and the page shows its label.
  The page imports this file, so it must not import anything server-only.
*/
export const HOOK_STAGES = [
  { key: "cutting", label: "Cutting the clip" },
  { key: "writing", label: "Writing hooks" },
  { key: "overlaying", label: "Adding the hook to the video" },
];
