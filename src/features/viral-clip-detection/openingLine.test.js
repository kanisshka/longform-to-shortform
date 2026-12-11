// Automatic tests for the opening line the AI reads. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { openingLine } from "./openingLine.js";

const words = (count) => Array.from({ length: count }, (_, index) => `word${index + 1}`);

test("a thought of one sentence is given as it is", () => {
  assert.equal(openingLine("Most people quit in week two, and here is why."), "Most people quit in week two, and here is why.");
});

test("only the first sentence of a longer thought is given", () => {
  assert.equal(
    openingLine("Most people write off December. They figure it's too late to start. But they are wrong."),
    "Most people write off December.",
  );
});

test("a question or an exclamation ends the sentence too", () => {
  assert.equal(openingLine("Did that make my life better? Probably not."), "Did that make my life better?");
  assert.equal(openingLine("Stop doing this right now! It costs you money."), "Stop doing this right now!");
  assert.equal(openingLine("Wait, what?! That cannot be right."), "Wait, what?!");
});

test("a closing quote stays with its sentence", () => {
  assert.equal(openingLine('She said "stop doing that." Then she left.'), 'She said "stop doing that."');
  assert.equal(openingLine("How do you command a crowd?” Everyone asks that."), "How do you command a crowd?”");
});

test("a full stop inside a number does not end the sentence", () => {
  assert.equal(
    openingLine("It costs 3.5 million dollars, maybe 5,000 more. Nobody tells you that."),
    "It costs 3.5 million dollars, maybe 5,000 more.",
  );
});

test("an ellipsis does not end the sentence", () => {
  assert.equal(openingLine("So I was thinking... maybe we should go. Next point."), "So I was thinking... maybe we should go.");
});

test("a thought with no end of sentence is given whole, up to 30 words", () => {
  assert.equal(openingLine("no full stop here but still a line"), "no full stop here but still a line");
  assert.equal(openingLine(words(45).join(" ")), words(30).join(" "));
});

test("a first sentence of more than 30 words is cut at 30 words", () => {
  const long = `${words(40).join(" ")}. And another sentence.`;
  assert.equal(openingLine(long), words(30).join(" "));
});

test("a first sentence of exactly 30 words is kept whole", () => {
  const sentence = `${words(30).join(" ")}.`;
  assert.equal(openingLine(`${sentence} More.`), sentence);
});

test("extra spaces and line breaks are tidied", () => {
  assert.equal(openingLine("  Most people \n quit   early.  Then more. "), "Most people quit early.");
});

test("an empty thought gives an empty line", () => {
  assert.equal(openingLine("   "), "");
});
