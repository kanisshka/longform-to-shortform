/*
  The caption editor shows a short's words as a few short paragraphs ("steps"), with no times on the screen.

  Every spoken word has its own slot with its time (see editWords.js), and only the text of a slot can change. These two
  functions turn the slots into paragraphs, and what the user typed back into the slots. No imports: the page uses them.
*/
const MIN_WORDS = 5; // a full stop or a pause ends a paragraph only after this many words, so none is tiny
const LONG_WORDS = 16; // from here on, a comma is a good place to end it
const MAX_WORDS = 22; // never longer than this
const PAUSE_SECONDS = 0.7;
const COMMA = /[,;:]$/;

export const splitWords = (text) => String(text).split(/\s+/).filter(Boolean);
const countWords = (words) => words.reduce((sum, word) => sum + splitWords(word.text).length, 0);

// `words`: [{ start, end, text }], one for each slot. Returns [{ from, to, text }]: the slots from..to-1 and their words.
export function toSteps(words) {
  const ranges = [];
  let from = 0;
  let comma = null; // the slot of the last comma in this paragraph that is far enough in to end it there
  const end = (to) => {
    ranges.push({ from, to, count: countWords(words.slice(from, to)) });
    from = to;
    comma = null;
  };
  words.forEach((word, index) => {
    const count = countWords(words.slice(from, index + 1));
    const next = words[index + 1];
    const last = splitWords(word.text).at(-1) ?? "";
    const sentenceOrPause = /[.?!]["')\]]*$/.test(last) || (next && next.start - word.end > PAUSE_SECONDS);
    if (count >= MIN_WORDS && COMMA.test(last)) comma = index;
    if (!next || (count >= MIN_WORDS && sentenceOrPause) || (count >= LONG_WORDS && COMMA.test(last))) end(index + 1);
    else if (count >= MAX_WORDS) end(comma === null ? index + 1 : comma + 1); // too long: go back to the last comma
  });

  // A last bit of one or two words, or words that were all removed, join the paragraph before (or after) them.
  const merged = [];
  for (const range of ranges) {
    const before = merged.at(-1);
    if (before && (range.count < 3 || before.count === 0)) {
      before.to = range.to;
      before.count += range.count;
    } else merged.push({ ...range });
  }
  return merged.map(({ from, to }) => ({ from, to, text: splitWords(words.slice(from, to).map((word) => word.text).join(" ")).join(" ") }));
}

/*
  `slots`: the texts of one paragraph's slots as they are now. `typed`: what the paragraph says after editing.
  Returns the new text of each slot. Words that did not change stay in their slot, so they keep their exact time. Changed
  words take the slots of the words they replace; an added word shares the slot of the word before it; a removed word
  leaves its slot empty.
*/
export function fitText(slots, typed) {
  const old = slots.flatMap((text, slot) => splitWords(text).map((word) => ({ word, slot })));
  const fresh = splitWords(typed);
  const result = slots.map(() => []);

  // longest[i][j]: how many words old (from i) and fresh (from j) still have in common, in order.
  const longest = Array.from({ length: old.length + 1 }, () => new Array(fresh.length + 1).fill(0));
  for (let i = old.length - 1; i >= 0; i -= 1) {
    for (let j = fresh.length - 1; j >= 0; j -= 1) {
      longest[i][j] = old[i].word === fresh[j] ? longest[i + 1][j + 1] + 1 : Math.max(longest[i + 1][j], longest[i][j + 1]);
    }
  }

  let gone = []; // old words with no match, since the last unchanged word
  let added = []; // new words with no match, since the last unchanged word
  let lastSlot = null;
  const placeChanges = (nextSlot) => {
    added.forEach((word, k) => {
      const slot = gone.length ? gone[Math.floor((k * gone.length) / added.length)].slot : (lastSlot ?? nextSlot ?? 0);
      result[slot].push(word);
    });
    gone = [];
    added = [];
  };

  let i = 0;
  let j = 0;
  while (i < old.length || j < fresh.length) {
    if (i < old.length && j < fresh.length && old[i].word === fresh[j]) {
      placeChanges(old[i].slot);
      result[old[i].slot].push(fresh[j]);
      lastSlot = old[i].slot;
      i += 1;
      j += 1;
    } else if (j >= fresh.length || (i < old.length && longest[i + 1][j] >= longest[i][j + 1])) {
      gone.push(old[i]);
      i += 1;
    } else {
      added.push(fresh[j]);
      j += 1;
    }
  }
  placeChanges(null);
  return result.map((words) => words.join(" "));
}
