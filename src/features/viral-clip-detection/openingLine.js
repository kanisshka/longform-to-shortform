// The longest opening line the AI is given, in words. A sentence that runs on is cut here.
const MAX_OPENING_WORDS = 30;

// The end of a sentence: a ? or !, or a full stop that is not part of "...", then any closing quotes or
// brackets, then a space or the end of the text. A full stop inside a number (3.5) has no space after it,
// so it does not count.
const FIRST_SENTENCE = /^.*?(?:[?!]+|(?<!\.)\.(?!\.))["')\]”’]*(?=\s|$)/s;

/*
  The opening line of a clip: the first sentence of its first thought, at most 30 words.

  A thought can run for 30 seconds (about 100 words) when the speaker does not stop, and a clip starts
  with the whole thought. But a viewer decides within the first sentence whether to keep watching, so that
  is what the AI should judge. It also makes each question to the AI faster: 1.3 seconds instead of
  3.6 for a 100-word thought, because the AI takes time to read every word.

  Tested on 47 real openings (three videos, English): the AI's score for the first sentence agreed with a
  hand judgement of the hook better than its score for the whole thought did (rank correlation 0.36 against
  0.13). Given the whole thought, it gave 9 or 10 to 27 of the 47, often because of something said later.
*/
export function openingLine(text) {
  const clean = text.trim().replace(/\s+/g, " ");
  const firstSentence = clean.match(FIRST_SENTENCE)?.[0] ?? clean;
  return firstSentence.split(" ").slice(0, MAX_OPENING_WORDS).join(" ");
}
