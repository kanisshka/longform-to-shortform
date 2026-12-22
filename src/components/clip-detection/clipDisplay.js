/*
  How clips are laid out on the results page: where a clip's band sits on the timeline, and the order the shorts are shown in.
*/

// A share of the video as a CSS percentage, rounded to two decimals: percent(30, 120) -> "25%"
function percent(part, whole) {
  return `${Math.round((part / whole) * 10000) / 100}%`;
}

// Where a clip's band sits along the timeline. The timeline's CSS reads these two values.
export function getBandPosition({ start, end }, durationSeconds) {
  return {
    "--start": percent(start, durationSeconds),
    "--length": percent(end - start, durationSeconds),
  };
}

// Clips in the order the page shows them: best viral score first. Clips with the same score keep their clip detection order.
// Each gets a `position` (1, 2, 3...), used to name it for screen readers. Its `rank` stays the clip's id (file names, URLs).
// (The word and colour for a score are in features/viral-score/combine.js.)
export function sortByViralScore(clips) {
  return [...clips]
    .sort((a, b) => b.viral.score - a.viral.score || a.rank - b.rank)
    .map((clip, index) => ({ ...clip, position: index + 1 }));
}
