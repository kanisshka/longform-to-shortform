/*
  Viral Score Analysis: turn the AI's scores and the measured signals into one score from 0 to 100.

  Half of the score is the AI's judgement and half is the five measured signals,
  each of those worth the same (see WEIGHT_AI).
*/
export const WEIGHT_AI = 0.5;

// The AI's combined score runs from 1 to 10. This puts it on the same 0 to 100 scale as the measured signals.
export function aiScoreTo100(score) {
  return Math.round(((score - 1) / 9) * 100);
}

export function combineViralScore({ aiScore, signalScores }) {
  const ai = aiScoreTo100(aiScore);
  const measured = signalScores.reduce((sum, score) => sum + score, 0) / signalScores.length;
  return Math.round(WEIGHT_AI * ai + (1 - WEIGHT_AI) * measured);
}

/*
  The recommendation for a short, from its score: Best, Better or Good, each on its own colour (green, blue, amber; all light
  enough for dark text to read clearly). Every short gets one of the three. Change the cut-off points here and every screen
  follows. They are set from the scores real videos get (mostly 55 to 80), so "Best" is rare but does happen.
*/
export const SCORE_TIERS = [
  { from: 75, name: "Best", color: "#34d399" },
  { from: 68, name: "Better", color: "#7cc4ff" },
  { from: -Infinity, name: "Good", color: "#fbbf24" },
];

export function getRecommendation(score) {
  return SCORE_TIERS.find(({ from }) => score >= from);
}

export function getScoreLabel(score) {
  return getRecommendation(score).name;
}
