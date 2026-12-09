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

export function getScoreLabel(score) {
  if (score >= 88) return "Excellent";
  if (score >= 75) return "High";
  if (score >= 60) return "Good";
  if (score >= 45) return "Fair";
  return "Low";
}
