// Automatic tests for the hook lines written without the AI. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { hooksWithoutAI } from "./hooksWithoutAI.js";

test("picks the sentences with the most curiosity cues first, and at most 3", () => {
  const text =
    "Thanks for being here. Why do you keep quitting in week two? And that is the whole problem right there. " +
    "I used to quit after three days every single time. The fix takes only five minutes a day.";

  assert.deepEqual(hooksWithoutAI(text), [
    "Why do you keep quitting in week two?", // a question, a number, "you", a tension word
    "The fix takes only five minutes a day", // a number and a tension word
    "I used to quit after three days every single time", // a number
  ]); // "Thanks for being here" has no cue, so it is the 4th and is left out
});

test("a sentence that carries on from the one before it is never a hook", () => {
  const hooks = hooksWithoutAI("But this is the real reason why. Because you never plan the day. Most people never plan their day.");
  assert.deepEqual(hooks, ["Most people never plan their day"]);
});

test("sentences that are too short or too long to read in 3 seconds are left out", () => {
  const tooShort = "Yes it is.";
  const tooLong = "This sentence just keeps going on and on with far too many words for anyone to read in three seconds.";
  assert.deepEqual(hooksWithoutAI(`${tooShort} ${tooLong}`), []);
});

test("on equal cues, the earlier sentence comes first", () => {
  assert.deepEqual(hooksWithoutAI("The first plain sentence here. The second plain sentence here."), [
    "The first plain sentence here",
    "The second plain sentence here",
  ]);
});

test("a full stop inside a number does not end a sentence", () => {
  assert.deepEqual(hooksWithoutAI("Growth was 3.5 percent last year."), ["Growth was 3.5 percent last year"]);
});

test("the same sentence twice is one hook", () => {
  assert.deepEqual(hooksWithoutAI("Why do we keep quitting? Why do we keep quitting?"), ["Why do we keep quitting?"]);
});

test("no text means no hooks", () => {
  assert.deepEqual(hooksWithoutAI(""), []);
  assert.deepEqual(hooksWithoutAI("   "), []);
});
