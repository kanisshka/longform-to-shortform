// Automatic tests for what the app does when the AI cannot be used. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { checkScore } from "./askGroq.js";
import { scoreOpeningsWithRules, titleWithoutAI } from "./withoutAI.js";

test("scores openings by their curiosity cues, on the AI's scale of 1 to 10", () => {
  const scores = scoreOpeningsWithRules([
    "Here is a plain sentence about nothing.", // no cue at all: the base points
    "Why do most people quit in week two?", // a question, a number, a tension word
    "Why do you never win the one race?", // a question, a number, "you", a tension word: every cue
  ]);

  assert.deepEqual(scores, [3, 8, 10]);
  scores.forEach(checkScore); // all whole numbers from 1 to 10
});

test("gives one score per opening, in the same order", () => {
  assert.deepEqual(scoreOpeningsWithRules([]), []);
  const openings = ["Plain words here.", "Is this a question?", "Plain words again."];
  const scores = scoreOpeningsWithRules(openings);
  assert.equal(scores.length, 3);
  assert.ok(scores[1] > scores[0]);
  assert.equal(scores[0], scores[2]);
});

test("a title is the first sentence of the clip, without its full stop", () => {
  const { title } = titleWithoutAI("Most people quit in week two. And here is why they do.");
  assert.equal(title, "Most people quit in week two");
});

test("a long sentence is kept whole, and a question keeps its question mark", () => {
  const sentence = "Do you think most young adults are just born good communicators or is it something that they have to learn and train?";
  assert.equal(titleWithoutAI(`${sentence} I think so.`).title, sentence);
});

test("only a run-on past 30 words is cut, and the cut is shown", () => {
  const words = (count) => Array.from({ length: count }, (_, i) => `word${i + 1}`).join(" ");
  assert.equal(titleWithoutAI(`${words(30)}.`).title, words(30));
  assert.equal(titleWithoutAI(words(45)).title, `${words(30)}…`);
});

test("a clip with no words gets a placeholder title", () => {
  assert.equal(titleWithoutAI("   ").title, "Untitled clip");
});

test("the description says plainly that the AI was not used", () => {
  const { reason } = titleWithoutAI("Some words here.");
  assert.match(reason, /AI was not available/);
  assert.match(reason, /measured score/);
});
