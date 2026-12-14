import { scoreCuriosity } from "../viral-score/signals.js";
import { cleanHooks } from "./hookText.js";

// A hook is read in 3 seconds, so a sentence must be short. Fewer words than this says too little.
const MIN_WORDS = 4;
const MAX_WORDS = 12;

// A sentence that starts like this carries on from the one before it, so it makes no sense as a first line.
const CARRIES_ON = /^(and|but|so|because|or|then|also)\b/i;

/*
  Hook lines for a clip without the AI, for when the AI cannot be used for now (see
  features/viral-clip-detection/withoutAI.js). They are sentences the speaker really says in the clip: the ones
  with the most curiosity cues first (a question, a number, "you", a tension word; see features/viral-score/signals.js),
  and the earlier sentence first when two have the same cues.

  Gives back up to 3 hooks, ready to draw, strongest first. An empty list means no sentence of the clip fits.
*/
export function hooksWithoutAI(clipText) {
  const sentences = clipText
    .trim()
    // Split after . ? or ! that is followed by a space. A full stop inside a number (3.5) has no space after it.
    .split(/(?<=[.?!])\s+/)
    .map((sentence, index) => ({ text: sentence.replace(/\.+$/, "").trim(), index }))
    .filter(({ text }) => {
      const wordCount = text.split(/\s+/).length;
      return wordCount >= MIN_WORDS && wordCount <= MAX_WORDS && !CARRIES_ON.test(text);
    })
    .map((sentence) => ({ ...sentence, score: scoreCuriosity(sentence.text).score }));

  const strongestFirst = sentences.toSorted((a, b) => b.score - a.score || a.index - b.index);
  return cleanHooks(strongestFirst.map(({ text }) => text));
}
