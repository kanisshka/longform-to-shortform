// Automatic tests for the paragraphs of the caption editor. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { fitText, toSteps } from "./captionSteps.js";

// Words of half a second each, one after the other; "|" in the sentence is a pause of one second.
function spoken(sentence) {
  let time = 0;
  const words = [];
  for (const text of sentence.split(" ")) {
    if (text === "|") time += 1;
    else {
      words.push({ start: time, end: time + 0.5, text });
      time += 0.5;
    }
  }
  return words;
}

const texts = (words) => toSteps(words).map((step) => step.text);

test("a paragraph ends at a full stop or a pause, but is never tiny", () => {
  assert.deepEqual(texts(spoken("Do you think it works? Yes. I think it really does work | and here is why it works")), [
    "Do you think it works?",
    "Yes. I think it really does work", // "Yes." alone would be tiny
    "and here is why it works",
  ]);
});

test("a long sentence breaks at a comma, or at 22 words at the latest, and every slot is in exactly one paragraph", () => {
  const long = spoken(`${"word ".repeat(17)}here, ${"more ".repeat(30)}end`);
  const steps = toSteps(long);
  assert.deepEqual(steps.map((step) => step.to - step.from), [18, 22, 9]);
  assert.equal(steps[0].from, 0);
  steps.slice(1).forEach((step, i) => assert.equal(step.from, steps[i].to));
  assert.equal(steps.at(-1).to, long.length);
});

test("a paragraph that gets too long goes back to its last comma, not the middle of a phrase", () => {
  const sentence = "I do think singing is something, you know, you can and train you can hone the craft and you can do a lot to make yourself a better singer.";
  assert.deepEqual(texts(spoken(sentence)), [
    "I do think singing is something, you know,",
    "you can and train you can hone the craft and you can do a lot to make yourself a better singer.",
  ]);
});

test("one or two words left at the end, or words that were removed, make no paragraph of their own", () => {
  assert.deepEqual(texts(spoken("This is the first sentence. Bye now")), ["This is the first sentence. Bye now"]);
  const removed = spoken("one two three four five. x x x x x. six seven eight nine ten.").map((word) => ({ ...word, text: word.text.startsWith("x") ? "" : word.text }));
  assert.deepEqual(texts(removed), ["one two three four five.", "six seven eight nine ten."]);
});

test("an unchanged paragraph leaves every slot as it was, two words in one slot included", () => {
  assert.deepEqual(fitText(["I", "love", "New York", ""], "I love New York"), ["I", "love", "New York", ""]);
});

test("a spelling fix changes only its own slot", () => {
  assert.deepEqual(fitText(["helo", "wrld", "today"], "hello wrld today"), ["hello", "wrld", "today"]);
  assert.deepEqual(fitText(["we", "train?", "yes"], "we train. yes"), ["we", "train.", "yes"]);
});

test("a removed word empties its slot; an added word shares the slot of the word before it", () => {
  assert.deepEqual(fitText(["so", "um", "we", "start"], "so we start"), ["so", "", "we", "start"]);
  assert.deepEqual(fitText(["we", "start", "now"], "we will start now"), ["we will", "start", "now"]);
  assert.deepEqual(fitText(["we", "start"], "Today we start"), ["Today we", "start"]);
  assert.deepEqual(fitText(["we", "start"], "we start today"), ["we", "start today"]);
});

test("several words rewritten as more or fewer words stay in the same place in time", () => {
  assert.deepEqual(fitText(["I", "wanna", "go"], "I want to go"), ["I", "want to", "go"]);
  assert.deepEqual(fitText(["it", "is", "a", "lot", "of", "work"], "it is much work"), ["it", "is", "much", "", "", "work"]);
  assert.deepEqual(fitText(["", ""], "brand new words"), ["brand new words", ""]);
  assert.deepEqual(fitText(["all", "gone"], ""), ["", ""]);
});
