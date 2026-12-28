/*
  Tighten a clip: work out which parts of it to keep so that long silences and filler words ("um", "uh")
  are removed. This file only does the arithmetic on times (no video), so it is easy to test.
  cutClip.js then cuts exactly those parts out of the video and joins them.

  The rules, in plain words:
  - Between two spoken words there is a gap. A gap is cut down to a short beat of 0.3 seconds when it is longer
    than 0.7 seconds (a long pause), or when a filler word sits in it ("um", "uh"). A shorter normal pause is left
    alone, because natural pauses make speech sound human.
  - The beat is split in two: 0.15 s of the old gap stays after the word before and 0.15 s before the word after.
    Whisper's word times can be off by a few hundredths of a second, so this margin stops a word being clipped.
  - A silence at the very start or end of the clip is cut the same way, except that the whole silent edge goes
    (only the 0.15 s margin next to the word stays).
  - Whisper often leaves "um" out of the text altogether. Then the gap where it was is just a gap,
    and it is only cut when it is a long pause.
  - If almost nothing would be removed (under 0.25 s), the clip is kept whole, so no needless joins are made.

  Only real filler sounds are removed. "like" and "you know" are left in, because they are often real words.
*/
const LONG_PAUSE_SECONDS = 0.7;
const BEAT_SECONDS = 0.3;
const EDGE_SECONDS = BEAT_SECONDS / 2;
const MIN_WORTH_CUTTING_SECONDS = 0.25;

const FILLER_WORDS = new Set(["um", "umm", "uh", "uhh", "uhm", "er", "erm", "hmm", "hm", "mm"]);

export function isFillerWord(text) {
  return FILLER_WORDS.has(text.toLowerCase().replace(/[^a-z]/g, ""));
}

/*
  `words` are the words of the whole video: { start, end, text }, in seconds, in order.
  Returns { keep, removedSeconds }: `keep` is a list of { start, end } in seconds of the whole video, in order.
  When there is nothing worth cutting, `keep` is one range: the whole clip.
*/
export function planKeepRanges(words, clipStart, clipEnd) {
  const wholeClip = { keep: [{ start: clipStart, end: clipEnd }], removedSeconds: 0 };

  // The words spoken in this clip (a word belongs to the clip when its middle is inside it).
  const clipWords = words.filter((word) => {
    const middle = (word.start + word.end) / 2;
    return middle >= clipStart && middle < clipEnd;
  });
  const spoken = clipWords.filter((word) => !isFillerWord(word.text));
  if (spoken.length === 0) return wholeClip; // nothing to anchor the cuts on

  // The cuts, as { start, end } stretches to throw away.
  const cuts = [];
  // `atClipStart` and `atClipEnd` say that the gap touches the edge of the clip: there is no word on that side,
  // so no margin is left on that side and the whole silent edge goes.
  const addCut = (start, end, containsFiller, { atClipStart = false, atClipEnd = false } = {}) => {
    const gap = end - start;
    if (gap > BEAT_SECONDS && (gap > LONG_PAUSE_SECONDS || containsFiller)) {
      cuts.push({ start: atClipStart ? start : start + EDGE_SECONDS, end: atClipEnd ? end : end - EDGE_SECONDS });
    }
  };
  const fillers = clipWords.filter((word) => isFillerWord(word.text)); // found once: this is asked for every gap
  const hasFillerBetween = (from, to) => fillers.some((word) => word.start >= from - 0.01 && word.end <= to + 0.01);

  addCut(clipStart, spoken[0].start, hasFillerBetween(clipStart, spoken[0].start), { atClipStart: true });
  for (let index = 1; index < spoken.length; index++) {
    const before = spoken[index - 1];
    const after = spoken[index];
    addCut(before.end, after.start, hasFillerBetween(before.end, after.start));
  }
  addCut(spoken.at(-1).end, clipEnd, hasFillerBetween(spoken.at(-1).end, clipEnd), { atClipEnd: true });

  const removedSeconds = cuts.reduce((total, cut) => total + (cut.end - cut.start), 0);
  if (removedSeconds < MIN_WORTH_CUTTING_SECONDS) return wholeClip;

  // Keep everything between the cuts.
  const keep = [];
  let position = clipStart;
  for (const cut of cuts) {
    if (cut.start > position) keep.push({ start: position, end: cut.start });
    position = Math.max(position, cut.end);
  }
  if (clipEnd > position) keep.push({ start: position, end: clipEnd });

  return { keep: keep.map(roundRange), removedSeconds: Math.round(removedSeconds * 1000) / 1000 };
}

/*
  Moves words (from the whole video) onto the tightened clip's own timeline, which starts at 0:
  the time a word has in the new clip is its old time minus everything cut out before it.
  Captions will need this, because the clip is shorter than the stretch it was cut from.
  Words that fall in a removed part are left out.
*/
export function remapWordsToTightClip(words, keep) {
  const result = [];
  let before = 0; // how many seconds of the new clip come before the current kept range
  for (const range of keep) {
    for (const word of words) {
      const middle = (word.start + word.end) / 2;
      if (middle < range.start || middle >= range.end) continue;
      result.push({
        start: round(Math.max(range.start, word.start) - range.start + before),
        end: round(Math.min(range.end, word.end) - range.start + before),
        text: word.text,
      });
    }
    before += range.end - range.start;
  }
  return result;
}

function roundRange(range) {
  return { start: round(range.start), end: round(range.end) };
}

function round(seconds) {
  return Math.round(seconds * 1000) / 1000;
}
