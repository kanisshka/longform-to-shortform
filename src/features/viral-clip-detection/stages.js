/*
  The stages of finding viral clips, in order.

  While a video is processed, the server saves which stage it is in (status.json),
  and the page shows the stage's label. Both sides use this list, so it must not
  import anything server-only.
*/
export const STAGES = [
  { key: "extracting", label: "Extracting audio" },
  { key: "transcribing", label: "Transcribing", hint: "This is the slowest step." },
  { key: "finding", label: "Finding moments" },
  { key: "rating", label: "Rating" },
  { key: "analyzing", label: "Scoring engagement" },
];
