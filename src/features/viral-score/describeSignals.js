import { aiScoreTo100, combineViralScore, getScoreLabel } from "./combine.js";
import {
  analyzeLoudness,
  getFirstSentence,
  measureWordsPerSecond,
  scoreCuriosity,
  scoreDeadAir,
  scoreEnergy,
  scoreLength,
  scorePace,
} from "./signals.js";

// A signal below this gets an "improve" note.
const WEAK_BELOW = 60;

/*
  Viral Score Analysis, part 2: everything about one clip, ready to save and show.

  `clip` is a clip from clips.json, `segments` the transcript, `samples` the clip's sound
  (see analyzeLoudness). Each signal has a score, a short fact ("38 s"), and, when the score is weak,
  a note that says in plain words what would make it better.
*/
export function analyzeClip({ clip, segments, samples }) {
  const seconds = clip.end - clip.start;
  const wordsPerSecond = measureWordsPerSecond(segments, clip.start, clip.end);
  const loudness = analyzeLoudness(samples);
  const text = segments
    .filter((segment) => segment.end > clip.start && segment.start < clip.end)
    .map((segment) => segment.text.trim())
    .join(" ");
  const curiosity = scoreCuriosity(getFirstSentence(text));

  const signals = [
    signal("length", "Length", scoreLength(seconds), `${Math.round(seconds)} s`, "15 to 45 seconds works best for Shorts, Reels and TikTok."),
    signal("pace", "Speaking pace", scorePace(wordsPerSecond), `${wordsPerSecond.toFixed(1)} words per second`, wordsPerSecond < 2.2 ? "The speech is slow. Trim pauses or pick a livelier part." : "The speech is very fast and may be hard to follow."),
    signal("energy", "Voice energy", scoreEnergy(loudness.energySpread), `loudness varies by ${loudness.energySpread.toFixed(1)} dB`, "The voice is fairly flat. Clips where the speaker stresses words keep attention better."),
    signal("deadAir", "Dead air", scoreDeadAir(loudness.silentShare, loudness.silentStartSeconds), `${Math.round(loudness.silentShare * 100)}% silence`, loudness.silentStartSeconds > 1 ? `The clip starts with ${loudness.silentStartSeconds.toFixed(1)} s of silence. Start the clip later.` : "There is a lot of silence inside the clip."),
    signal("curiosity", "Curiosity in the first sentence", curiosity.score, curiosity.cues.length ? `opening has ${curiosity.cues.join(", ")}` : "no question, number, \u201Cyou\u201D or tension word", "The opening has few hooks. A question, a number or a direct \u201Cyou\u201D keeps viewers watching."),
  ];

  // The AI's part is how well its opening hooks. Videos processed before 2026-12-10 also have `score`,
  // the average of four AI questions (hook, standalone, value, ending), and keep using that.
  // `by` is "rules" when the AI was not available and simple rules scored the opening instead (see withoutAI.js).
  const aiScore = clip.score ?? clip.hook;
  const score = combineViralScore({ aiScore, signalScores: signals.map((item) => item.score) });
  const aiAnswers = Object.entries({ hook: clip.hook, standalone: clip.standalone, value: clip.value, ending: clip.ending });
  return {
    rank: clip.rank,
    score,
    label: getScoreLabel(score),
    ai: {
      score: aiScoreTo100(aiScore),
      ...(clip.hookBy ? { by: clip.hookBy } : {}),
      ...Object.fromEntries(aiAnswers.filter(([, answer]) => answer !== undefined)),
    },
    signals,
  };
}

function signal(key, label, score, detail, weakNote) {
  return { key, label, score, detail, ...(score < WEAK_BELOW ? { note: weakNote } : {}) };
}
