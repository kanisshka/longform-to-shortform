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

// The same colours for a viral score, which runs from 0 to 100 (so 50 or less is red and 100 is green).
export function getViralColor(score) {
  return getScoreColor(score / 10);
}

// Clips in the order the page shows them: best viral score first. Clips with the same score keep their clip detection order.
// Each gets a `position` (1, 2, 3...) for the number on the card. Its `rank` stays the clip's id (file names, URLs).
export function sortByViralScore(clips) {
  return [...clips]
    .sort((a, b) => b.viral.score - a.viral.score || a.rank - b.rank)
    .map((clip, index) => ({ ...clip, position: index + 1 }));
}

// Red for a weak score, through yellow, to green for a strong one.
// A score of 5 or less is all the same red, because clips that weak never reach the top.
export function getScoreColor(score) {
  const strength = Math.min(Math.max((score - 5) / 5, 0), 1);
  return `hsl(${Math.round(strength * 120)} 65% 62%)`;
}
