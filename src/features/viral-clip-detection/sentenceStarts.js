/*
  Correct where each sentence starts, by listening to the audio. Without this, a short can lose its first word.

  Whisper gives two sets of times, and at the start of a sentence they often disagree:
  - the sentence's start can be a little late, after the first word has already begun;
  - the first word's start can be far too early, with the pause before it counted as part of the word.
  Clips are cut at sentence times and captions use word times, so the first word was cut off in the sound,
  or left out of the captions.

  The fix: find the quiet just before the sentence, and the moment the sound comes back. That moment (less a tiny
  margin) becomes the start of both the sentence and its first word. When there is no clear quiet (music, noise,
  no pause between sentences), the sentence keeps Groq's time.

  A sentence that was cut out of the middle of a line (splitSentences.js) says with `notBefore` when the word before it
  ends. Nothing before that is looked at: with no pause, an earlier gap would pull that word into this sentence.

  Either way, words are then kept on their own side of the sentence start: with no pause, Groq sometimes times a
  sentence's first word inside the sentence before it.
*/
const FRAME_SECONDS = 0.01; // loudness is measured in steps of 10 ms
const LOOK_BEFORE_SECONDS = 0.8; // the quiet is looked for this far before the sentence time...
const LOOK_AFTER_SECONDS = 0.15; // ...and may begin at most this far after it
const LOOK_FOR_SOUND_SECONDS = 0.6; // how far past the sentence time the sound may come back
const QUIET_ABOVE_FLOOR_DB = 10; // "quiet" is within this much of the quietest moment nearby
const MIN_CONTRAST_DB = 15; // speech must be at least this much louder than the quietest moment
const MIN_QUIET_SECONDS = 0.08; // shorter dips are gaps inside a word (like before a "t"), not a pause
const MIN_QUIET_AFTER_SECONDS = 0.15; // a quiet beginning after the sentence time must be a real pause
const MARGIN_SECONDS = 0.08; // kept before the sound, so the soft beginning of a word is not clipped
const STEP_SECONDS = 0.02; // words pushed to the same moment are spaced by this, so they keep their order

// The first word's stretch of time can end or begin this far from its sentence's start time.
const WORD_DISTANCE_SECONDS = 0.8;

/*
  Where the sound of a sentence really begins, or null when it can't be told.
  `levels` are loudness values in decibels, one for every 10 ms, the first one at `from` seconds.
  `time` is the sentence start Groq gave.
*/
export function findSpeechStart(levels, from, time) {
  if (levels.length === 0) return null;
  const floor = Math.min(...levels);
  if (Math.max(...levels) - floor < MIN_CONTRAST_DB) return null; // no pause to be heard

  const timeOfFrame = (index) => from + index * FRAME_SECONDS;
  let found = null;
  let quietSince = null; // the frame where the current quiet stretch began
  for (let index = 0; index < levels.length; index++) {
    if (levels[index] <= floor + QUIET_ABOVE_FLOOR_DB) {
      quietSince ??= index;
      continue;
    }
    if (quietSince === null) continue;

    // The sound just came back. Was the quiet before it long enough, and early enough? The last one that fits wins.
    const startsAt = timeOfFrame(quietSince);
    const length = (index - quietSince) * FRAME_SECONDS;
    const needed = startsAt > time ? MIN_QUIET_AFTER_SECONDS : MIN_QUIET_SECONDS;
    if (startsAt <= time + LOOK_AFTER_SECONDS && length >= needed - 0.001) {
      found = Math.max(startsAt, timeOfFrame(index) - MARGIN_SECONDS);
    }
    quietSince = null;
  }
  return found === null ? null : Math.round(found * 1000) / 1000;
}

/*
  Returns new { segments, words } with the sentence starts corrected.
  `words` must be in the order they are said (as Groq lists them, before cleanWordTimes sorts them by time).
  `readLevels(from, to)` gives the loudness of that stretch of audio, one value for every 10 ms.
*/
export async function correctSentenceStarts(segments, words, readLevels) {
  const newSegments = segments.map((segment) => ({ ...segment }));
  const newWords = words.map((word) => ({ ...word }));

  let searchFrom = 0; // each sentence's first word comes after the one before it
  for (const [index, segment] of newSegments.entries()) {
    const notBefore = segment.notBefore ?? 0;
    delete segment.notBefore;
    const at = findFirstWord(newWords, segment, searchFrom);
    if (at < 0) continue;
    searchFrom = at + 1;
    const first = newWords[at];

    const from = Math.max(0, segment.start - LOOK_BEFORE_SECONDS, Math.min(notBefore, segment.start));
    const levels = await readLevels(from, segment.start + LOOK_FOR_SOUND_SECONDS);
    const start = findSpeechStart(levels, from, segment.start);
    const before = newSegments[index - 1];
    // Never move a start past the sentence's own end, or back over the whole sentence before.
    if (start !== null && start < segment.end && !(before && start <= before.start)) {
      segment.start = start;
      if (before && before.end > start) before.end = start;
      first.start = start; // this may be later or earlier than Groq said
      first.end = Math.max(first.end, start + 0.1);
    }
    separateWords(newWords, at, segment.start);
  }
  return { segments: newSegments, words: newWords };
}

// Where in the list the word a sentence begins with is (the same text, at about the same time), or -1.
function findFirstWord(words, segment, searchFrom) {
  const plain = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const firstText = plain(segment.text.split(/\s+/)[0]);
  // 0 when the word's time covers the sentence start. (Its start alone can be seconds early after a long pause.)
  const distance = (word) => Math.max(0, word.start - segment.start, segment.start - word.end);

  let best = -1;
  for (let index = searchFrom; index < words.length; index++) {
    const word = words[index];
    if (distance(word) > WORD_DISTANCE_SECONDS || plain(word.text) !== firstText) continue;
    if (best < 0 || distance(word) < distance(words[best])) best = index;
  }
  return best;
}

/*
  Keeps the words before position `at` before `time`, and the words from `at` on after it.
  Changes the words in place (they are already copies).
*/
function separateWords(words, at, time) {
  for (let index = at - 1; index >= 0 && words[index].end > time; index--) {
    words[index].end = time;
    words[index].start = Math.min(words[index].start, time - STEP_SECONDS);
  }
  for (let index = at; index < words.length; index++) {
    const earliest = time + (index - at) * STEP_SECONDS;
    if (words[index].start >= earliest) break;
    words[index].start = earliest;
    words[index].end = Math.max(words[index].end, earliest + STEP_SECONDS);
  }
}
