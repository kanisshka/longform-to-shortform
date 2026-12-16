/*
  Word-level timestamps: the start and end time of every single word, for captions that
  highlight one word at a time. (The segments in transcript.json only time whole sentences.)

  A word looks like { start, end, text }, in seconds from the start of the whole video.
*/

// A word counts as part of a kept segment when its middle is inside the segment, give or take this much.
// (Groq's segment edges and word edges can differ by a few hundredths of a second.)
const EDGE_TOLERANCE_SECONDS = 0.25;

/*
  Turns Groq's answer for one piece into our words.
  - `offsetSeconds` is where the piece starts in the whole audio, so the times fit the whole video.
  - `keptSegments` are the segments we kept for this piece (already moved by the offset). Words that fall in a
    segment we threw away (a sound tag, or words Whisper invented in a silence) are thrown away too.
  Groq names the word field "word"; we call it "text", like the segments.
  A reply with no `words` gives an empty list: the transcript still works, it just has no word times.
*/
export function readWords(reply, offsetSeconds, keptSegments) {
  if (!Array.isArray(reply?.words)) return [];

  const words = [];
  for (const raw of reply.words) {
    if (!Number.isFinite(raw?.start) || !Number.isFinite(raw?.end) || typeof raw?.word !== "string") {
      throw new Error("Groq's answer had a word this app could not read.");
    }
    const text = raw.word.trim();
    if (text === "") continue;

    const start = roundToMilliseconds(raw.start + offsetSeconds);
    const end = roundToMilliseconds(Math.max(raw.end, raw.start) + offsetSeconds);
    const middle = (start + end) / 2;
    const insideKeptSegment = keptSegments.some(
      (segment) => middle >= segment.start - EDGE_TOLERANCE_SECONDS && middle <= segment.end + EDGE_TOLERANCE_SECONDS,
    );
    if (insideKeptSegment) words.push({ start, end, text });
  }
  return words;
}

/*
  Puts the words in order and makes sure no word ends after the next one starts.
  Groq's neighbouring words sometimes overlap by a few milliseconds (123 times in 15 minutes of speech),
  and captions need each word to be over before the next begins. A word that would have to
  be cut to less than nothing becomes a zero-length word instead of going backwards.
*/
export function cleanWordTimes(words) {
  const sorted = words.map((word) => ({ ...word })).sort((a, b) => a.start - b.start || a.end - b.end);

  for (let index = 1; index < sorted.length; index++) {
    const before = sorted[index - 1];
    const now = sorted[index];
    if (before.end > now.start) before.end = Math.max(before.start, now.start);
  }
  return sorted;
}

/*
  The words that are spoken inside a clip, with their times moved so that the clip starts at 0
  (captions are drawn on the clip, not on the whole video).
  A word belongs to the clip when its middle is inside it. A word at the edge is cut to fit.
*/
export function getClipWords(words, clipStart, clipEnd) {
  const clipLength = clipEnd - clipStart;
  return words
    .filter((word) => {
      const middle = (word.start + word.end) / 2;
      return middle >= clipStart && middle < clipEnd;
    })
    .map((word) => ({
      start: roundToMilliseconds(Math.max(0, word.start - clipStart)),
      end: roundToMilliseconds(Math.min(clipLength, word.end - clipStart)),
      text: word.text,
    }));
}

function roundToMilliseconds(seconds) {
  return Math.round(seconds * 1000) / 1000;
}
