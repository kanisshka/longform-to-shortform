// Automatic tests for the measured signals and the combined score. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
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

const RATE = 16000;

// `seconds` of a steady tone at `amplitude` (of 32768). Amplitude 0 is silence.
function tone(seconds, amplitude) {
  return Int16Array.from({ length: seconds * RATE }, (_, i) => Math.round(amplitude * Math.sin(i / 20)));
}
const join = (...parts) => Int16Array.from(parts.flatMap((part) => [...part]));

test("length: 15 to 60 seconds is best, and clips outside that lose points", () => {
  assert.equal(scoreLength(15), 100);
  assert.equal(scoreLength(40), 100);
  assert.equal(scoreLength(50), 100);
  assert.equal(scoreLength(60), 100);
  assert.equal(scoreLength(90), 50);
  assert.equal(scoreLength(120), 0);
  assert.equal(scoreLength(12.5), 50);
  assert.equal(scoreLength(3), 0);
});

test("pace: normal speech is best, slow and rushed speech lose points", () => {
  assert.equal(scorePace(2.7), 100);
  assert.equal(scorePace(1.0), 0);
  assert.equal(scorePace(5.5), 0);
  assert.ok(scorePace(1.6) > 0 && scorePace(1.6) < 100);
  assert.ok(scorePace(4.1) > 0 && scorePace(4.1) < 100);
});

test("words per second counts the part of a transcript piece that lies inside the clip", () => {
  const segments = [
    { start: 0, end: 10, text: "one two three four five six seven eight nine ten" }, // 10 words, 1 per second
    { start: 10, end: 20, text: "a b c d e f g h i j" },
  ];
  assert.equal(measureWordsPerSecond(segments, 0, 20), 1);
  assert.equal(measureWordsPerSecond(segments, 5, 10), 1); // half of the first piece: 5 words in 5 seconds
  assert.equal(measureWordsPerSecond(segments, 30, 40), 0);
});

test("loudness: a steady tone is flat and has no silence", () => {
  const result = analyzeLoudness(tone(4, 8000), RATE);
  assert.ok(result.energySpread < 0.5, `spread ${result.energySpread}`);
  assert.equal(result.silentShare, 0);
  assert.equal(result.silentStartSeconds, 0);
});

test("loudness: finds silence at the start and counts the share of silence", () => {
  const result = analyzeLoudness(join(tone(2, 0), tone(6, 8000)), RATE);
  assert.equal(result.silentStartSeconds, 2);
  assert.equal(result.silentShare, 0.25);
});

test("loudness: a voice that goes up and down has a bigger spread than a flat one", () => {
  const lively = analyzeLoudness(join(tone(1, 12000), tone(1, 2500), tone(1, 9000), tone(1, 1500), tone(1, 12000)), RATE);
  const flat = analyzeLoudness(tone(5, 8000), RATE);
  assert.ok(lively.energySpread > flat.energySpread + 5);
  assert.ok(scoreEnergy(lively.energySpread) > scoreEnergy(flat.energySpread));
});

test("loudness: sound that is not there at all counts as all silence", () => {
  assert.equal(analyzeLoudness(new Int16Array(0), RATE).silentShare, 1);
  assert.equal(analyzeLoudness(tone(3, 0), RATE).silentShare, 1);
});

test("energy and dead air scores", () => {
  assert.equal(scoreEnergy(2), 0);
  assert.equal(scoreEnergy(7), 100);
  assert.equal(scoreDeadAir(0.02, 0), 100);
  assert.equal(scoreDeadAir(0.3, 0), 0);
  assert.equal(scoreDeadAir(0.02, 3), 60); // a 3 second silent start costs 40 points
  assert.equal(scoreDeadAir(0.3, 5), 0); // never below 0
});

test("the first sentence ends at the first full stop, question mark or exclamation mark", () => {
  assert.equal(getFirstSentence("Why does fear win? Because we let it."), "Why does fear win?");
  assert.equal(getFirstSentence("  Hello there.  More text. "), "Hello there.");
  assert.equal(getFirstSentence("no punctuation at all"), "no punctuation at all");
  assert.equal(getFirstSentence(Array.from({ length: 40 }, (_, i) => `w${i}`).join(" ")).split(" ").length, 20);
});

test("curiosity cues add points; an opening with no cue still gets the base score", () => {
  assert.deepEqual(scoreCuriosity("The weather was fine."), { score: 25, cues: [] });
  assert.deepEqual(scoreCuriosity("Why do most people quit after 2 weeks?"), {
    score: 80, // 25 base + question 25 + number 15 + tension word 15
    cues: ["a question", "a number", "a tension word"],
  });
  assert.equal(scoreCuriosity("You can do this.").score, 45);
  assert.equal(scoreCuriosity("What is a habit.").cues[0], "a question"); // starts with a question word even without "?"
});

test("the AI's 1 to 10 score is put on a 0 to 100 scale", () => {
  assert.equal(aiScoreTo100(1), 0);
  assert.equal(aiScoreTo100(10), 100);
  assert.equal(aiScoreTo100(5.5), 50);
});

test("half of the viral score is the AI's and half is the measured signals", () => {
  assert.equal(combineViralScore({ aiScore: 10, signalScores: [0, 0, 0, 0, 0] }), 50);
  assert.equal(combineViralScore({ aiScore: 1, signalScores: [100, 100, 100, 100, 100] }), 50);
  assert.equal(combineViralScore({ aiScore: 10, signalScores: [100, 100, 100, 100, 100] }), 100);
  assert.equal(combineViralScore({ aiScore: 1, signalScores: [0, 0, 0, 0, 0] }), 0);
  assert.equal(combineViralScore({ aiScore: 8.8, signalScores: [100, 100, 40, 100, 45] }), 82); // 0.5*87 + 0.5*77
});

test("labels", () => {
  assert.deepEqual([30, 59, 60, 67, 68, 74, 75, 100].map(getScoreLabel), ["Good", "Good", "Good", "Good", "Better", "Better", "Best", "Best"]);
});
