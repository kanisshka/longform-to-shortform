/*
  How a clip looks on the results page: where its band sits on the timeline,
  and which colour its score gets.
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

// The colour of a viral score. One colour per label (see viral-score/combine.js getScoreLabel), from green (excellent) to red (low), so
// the colour and the word always agree. All of them are light enough for dark text (#100f0e) to read clearly on a dark page.
const SCORE_COLORS = [
  { from: 88, color: "#34d399" }, // Excellent: green
  { from: 75, color: "#a3e635" }, // High: lime
  { from: 60, color: "#fbbf24" }, // Good: amber
  { from: 45, color: "#fb923c" }, // Fair: orange
  { from: -Infinity, color: "#f87171" }, // Low: red
];
export const SCORE_TEXT_COLOR = "#100f0e";

export function getViralColor(score) {
  return SCORE_COLORS.find(({ from }) => score >= from).color;
}

// Clips in the order the page shows them: best viral score first. Clips with the same score keep their clip detection order.
// Each gets a `position` (1, 2, 3...) for the number on the card. Its `rank` stays the clip's id (file names, URLs).
export function sortByViralScore(clips) {
  return [...clips]
    .sort((a, b) => b.viral.score - a.viral.score || a.rank - b.rank)
    .map((clip, index) => ({ ...clip, position: index + 1 }));
}
