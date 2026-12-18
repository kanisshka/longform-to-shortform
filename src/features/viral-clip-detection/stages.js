/*
  The stages of finding viral clips, in order.

  While a video is processed, the server saves which stage it is in (status.json),
  and the page shows the stage's label. Both sides use this list, so it must not
  import anything server-only.
*/
export const STAGES = [
  { key: "extracting", label: "Preparing your video" },
  { key: "transcribing", label: "Listening to what is said" },
  { key: "finding", label: "Finding the best moments" },
  { key: "rating", label: "Picking the strongest ones" },
  { key: "analyzing", label: "Checking how they will do" },
];
