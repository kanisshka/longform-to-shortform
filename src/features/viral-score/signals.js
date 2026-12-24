/*
  Viral Score Analysis: the five signals that are MEASURED by plain code (no AI).
  Each one turns a fact about the clip into a score from 0 to 100.

  The limits below are rules of thumb from common short-video advice, not numbers learned from
  real view counts. They are written as named constants so they are easy to find and change.
*/

// Moves `value` from the range [from, to] onto 0..100, and stops at the ends. (`from` and `to` can be in either order.)
function scale(value, from, to) {
  return Math.round(Math.min(Math.max((value - from) / (to - from), 0), 1) * 100);
}

// ---------- 1. Length ----------
const LENGTH_BEST_FROM = 40; // seconds. The same range clips are cut to (see findCandidates.js)
const LENGTH_BEST_TO = 60;
const LENGTH_TOO_SHORT = 10; // 0 points at or below this
const LENGTH_TOO_LONG = 120; // 0 points at or above this

export function scoreLength(seconds) {
  if (seconds < LENGTH_BEST_FROM) return scale(seconds, LENGTH_TOO_SHORT, LENGTH_BEST_FROM);
  if (seconds <= LENGTH_BEST_TO) return 100;
  return scale(seconds, LENGTH_TOO_LONG, LENGTH_BEST_TO);
}

// ---------- 2. Speaking pace ----------
const PACE_BEST_FROM = 2.2; // words per second
const PACE_BEST_TO = 3.2;
const PACE_TOO_SLOW = 1.0;
const PACE_TOO_FAST = 5.0;

export function scorePace(wordsPerSecond) {
  if (wordsPerSecond < PACE_BEST_FROM) return scale(wordsPerSecond, PACE_TOO_SLOW, PACE_BEST_FROM);
  if (wordsPerSecond <= PACE_BEST_TO) return 100;
  return scale(wordsPerSecond, PACE_TOO_FAST, PACE_BEST_TO);
}

// How many words are spoken per second inside the clip.
// A transcript piece that is only partly inside the clip counts for the part that is inside.
export function measureWordsPerSecond(segments, start, end) {
  let words = 0;
  for (const segment of segments) {
    const overlap = Math.min(segment.end, end) - Math.max(segment.start, start);
    const length = segment.end - segment.start;
    if (overlap <= 0 || length <= 0) continue;
    const count = segment.text.trim().split(/\s+/).filter(Boolean).length;
    words += count * (overlap / length);
  }
  return words / (end - start);
}

// ---------- 3 and 4. Energy and dead air (both come from the loudness over time) ----------
const FRAME_SECONDS = 0.25;
const SILENCE_BELOW_LOUD_DB = 25; // a frame this much quieter than the loud parts counts as silence
const ABSOLUTE_FLOOR_DB = -60; // and anything quieter than this is silence, whatever the rest is
const ENERGY_FLAT_DB = 2; // loudness varies this little: 0 points (a monotone)
const ENERGY_LIVELY_DB = 7; // loudness varies this much: 100 points
const DEAD_AIR_OK = 0.05; // up to this share of silence is normal (breaths, short pauses)
const DEAD_AIR_BAD = 0.3;
const SILENT_START_OK_SECONDS = 1;

/*
  Looks at the clip's sound (`samples`: 16-bit numbers, `sampleRate` per second) in pieces of a quarter second.
  Gives back:
    energySpread    how much the voice's loudness moves up and down, in dB (low = monotone)
    silentShare     the share of the clip that is silent (0 to 1)
    silentStartSeconds  how long the clip starts with silence
*/
export function analyzeLoudness(samples, sampleRate = 16000) {
  const frameLength = Math.round(FRAME_SECONDS * sampleRate);
  const levels = []; // loudness of each piece, in dB (0 is the loudest possible, quiet is very negative)

  for (let from = 0; from + frameLength <= samples.length; from += frameLength) {
    let sumOfSquares = 0;
    for (let i = from; i < from + frameLength; i++) sumOfSquares += samples[i] * samples[i];
    const rms = Math.sqrt(sumOfSquares / frameLength) / 32768;
    levels.push(20 * Math.log10(rms + 1e-9));
  }
  if (levels.length === 0) return { energySpread: 0, silentShare: 1, silentStartSeconds: 0 };

  const sorted = [...levels].sort((a, b) => a - b);
  const loudLevel = sorted[Math.floor(sorted.length * 0.9)];
  const threshold = Math.max(loudLevel - SILENCE_BELOW_LOUD_DB, ABSOLUTE_FLOOR_DB);

  const isSilent = levels.map((level) => level < threshold);
  const voiced = levels.filter((_, index) => !isSilent[index]);

  let silentFrames = 0;
  while (silentFrames < isSilent.length && isSilent[silentFrames]) silentFrames++;

  return {
    energySpread: voiced.length < 4 ? 0 : standardDeviation(voiced),
    silentShare: isSilent.filter(Boolean).length / isSilent.length,
    silentStartSeconds: silentFrames * FRAME_SECONDS,
  };
}

function standardDeviation(values) {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length);
}

export function scoreEnergy(energySpread) {
  return scale(energySpread, ENERGY_FLAT_DB, ENERGY_LIVELY_DB);
}

// Silence costs points, and silence at the very start costs extra, because viewers scroll away from it.
export function scoreDeadAir(silentShare, silentStartSeconds) {
  const shareScore = scale(silentShare, DEAD_AIR_BAD, DEAD_AIR_OK);
  const startPenalty = Math.min(40, Math.max(0, silentStartSeconds - SILENT_START_OK_SECONDS) * 20);
  return Math.max(0, Math.round(shareScore - startPenalty));
}

// ---------- 5. Curiosity cues in the first sentence ----------
const CUES = [
  { key: "question", label: "a question", points: 25, test: (s) => s.includes("?") || /^(what|why|how|who|when|do you|did you|are you|is it|can you|have you)\b/i.test(s) },
  { key: "number", label: "a number", points: 15, test: (s) => /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|hundred|thousand|million)\b/i.test(s) },
  { key: "you", label: "\u201Cyou\u201D", points: 20, test: (s) => /\b(you|your|you're|yours)\b/i.test(s) },
  { key: "tension", label: "a tension word", points: 15, test: (s) => /\b(but|never|most people|nobody|no one|wrong|mistake|secret|truth|why|stop|biggest|only|real reason)\b/i.test(s) },
];
const CURIOSITY_BASE = 25; // an opening with no cue at all still gets this

// The clip's first sentence: up to the first . ? or !, or the first 20 words when there is none.
export function getFirstSentence(text) {
  const clean = text.trim();
  const match = /^.*?[.?!](\s|$)/.exec(clean);
  const sentence = match ? match[0] : clean.split(/\s+/).slice(0, 20).join(" ");
  return sentence.trim();
}

// Returns the score and the names of the cues that were found.
export function scoreCuriosity(firstSentence) {
  const found = CUES.filter((cue) => cue.test(firstSentence));
  const score = Math.min(100, CURIOSITY_BASE + found.reduce((sum, cue) => sum + cue.points, 0));
  return { score, cues: found.map((cue) => cue.label) };
}
