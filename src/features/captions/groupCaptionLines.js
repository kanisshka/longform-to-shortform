/*
  Word-by-word captions, Step 1: group the spoken words into caption lines, one line on the screen at a time.

  `words` are { start, end, text } in seconds, counted from the start of the clip, in order.
  A line ends (and the next one starts) when:
  - it already has `wordsPerLine` words, or the next word would make it longer than `maxChars` letters
    (so it always fits the width of the picture);
  - the speaker paused for more than 0.7 seconds before the next word;
  - the word before ended a sentence (. ! ?), so a new sentence starts on a fresh line.
  Returns [{ start, end, words }].
*/
const LONG_PAUSE_SECONDS = 0.7;
const SENTENCE_END = /[.!?]["')\]]*$/;

export function groupCaptionLines(words, { wordsPerLine, maxChars }) {
  const lines = [];
  let current = [];

  for (const word of words) {
    const before = current.at(-1);
    const tooMany = current.length >= wordsPerLine;
    const tooLong = current.length > 0 && lengthOf([...current, word]) > maxChars;
    const afterPause = before && word.start - before.end > LONG_PAUSE_SECONDS;
    const afterSentence = before && SENTENCE_END.test(before.text);

    if (current.length > 0 && (tooMany || tooLong || afterPause || afterSentence)) {
      lines.push(makeLine(current));
      current = [];
    }
    current.push(word);
  }
  if (current.length > 0) lines.push(makeLine(current));
  return lines;
}

const lengthOf = (words) => words.map((word) => word.text).join(" ").length;
const makeLine = (words) => ({ start: words[0].start, end: words.at(-1).end, words });
