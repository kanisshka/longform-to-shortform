/*
  Cut Whisper's lines wherever a sentence ends, so that a sentence ending is always the end of a line.

  Why: Whisper often ends one sentence and starts the next inside the same line, but the later steps only look at
  how a line ENDS. In one 10-minute podcast, 70 of its 93 sentence endings were in the middle of a line, so clips
  could not start or end there, and only 38% of the video could become a short.

  The times of the cut come from the word times.
*/
import { endsSentence } from "./groupIntoThoughts.js";

// Short forms whose full stop does not end a sentence ("Dr. Smith").
const SHORT_FORM = /^["'“‘(\[]*(mr|mrs|ms|dr|prof|sr|jr|st|mt|vs)\.$/i;
// A sentence does not start with a small letter ("e.g. this one", "the U.S. today").
const STARTS_SMALL = /^["'“‘(\[]*\p{Ll}/u;
const TAIL_SECONDS = 0.2; // kept after a sentence's last word, so that the end of the word is not clipped
const EARLY_SECONDS = 1; // a word that ended this long before a line began is not part of it
const LOOK_AHEAD_WORDS = 5; // how far past the last match a line's next word is looked for

const plain = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/*
  `segments` are Whisper's lines ({ start, end, text }). `words` ({ start, end, text }) must be in the order they are said.
  Returns new lines of the same shape. A line is left whole where its words cannot be found.
  A line that was cut out of another also gets `notBefore`: the time the word before it ends. The first-word check
  (sentenceStarts.js) does not look earlier than that, and takes it off again.
*/
export function splitAtSentenceEnds(segments, words) {
  let next = 0; // the words are in order, so each line's words come after those of the line before
  return segments.flatMap((segment) => {
    while (next < words.length && words[next].end < segment.start - EARLY_SECONDS) next++;

    const tokens = segment.text.split(/\s+/).filter(Boolean);
    const timed = tokens.map((token) => {
      for (let index = next; index < Math.min(words.length, next + LOOK_AHEAD_WORDS); index++) {
        if (plain(words[index].text) !== plain(token)) continue;
        next = index + 1;
        return words[index];
      }
      return null;
    });
    return splitLine(segment, tokens, timed);
  });
}

// `timed[i]` is the word of `tokens[i]`, or null when it was not found.
function splitLine(segment, tokens, timed) {
  const pieces = [];
  let from = 0; // the first token of the piece being built
  let start = segment.start;
  let notBefore; // stays unset for the first piece, which starts where Whisper's line did

  for (let i = 0; i < tokens.length - 1; i++) {
    if (!endsSentence(tokens[i]) || SHORT_FORM.test(tokens[i]) || STARTS_SMALL.test(tokens[i + 1])) continue;
    const last = timed[i];
    const first = timed[i + 1];
    // Without both times, or with times that would make an empty piece, the two sentences stay together.
    if (!last || !first || first.start <= start || first.start >= segment.end) continue;

    const end = Math.max(Math.min(last.end + TAIL_SECONDS, first.start), start);
    pieces.push(piece(start, Math.round(end * 1000) / 1000, tokens.slice(from, i + 1), notBefore));
    from = i + 1;
    start = first.start;
    notBefore = last.end;
  }

  if (from === 0) return [segment];
  pieces.push(piece(start, segment.end, tokens.slice(from), notBefore));
  return pieces;
}

const piece = (start, end, tokens, notBefore) => ({ start, end, text: tokens.join(" "), ...(notBefore === undefined ? {} : { notBefore }) });
