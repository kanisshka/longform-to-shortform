import { endsSentence } from "./groupIntoThoughts.js";
import { readJobJson, writeJobJson } from "./jobStorage.js";

const MIN_CLIP_SECONDS = 20;
const MAX_CLIP_SECONDS = 60;

// Words that only carry on from the sentence before ("And that is why...", "So here is the next one").
// A clip that opens on one makes no sense to a viewer who has not seen what came before.
// They are the same words the AI's rubric for openings counts as "continues a previous sentence" (see rateOpenings.js).
// Whole words only, so "Sorry" and "Android" are fine. A quote or bracket in front of the word is ignored.
const CONTINUATION_WORD = /^["'“‘(]*(and|but|so|because|or)\b/i;

/*
  Step 5: list the possible clips.

  A clip is made of whole thoughts (from Step 4) joined back to back, and it is 20 to 60 seconds long.
  It has to start and end cleanly, so a viewer is not dropped into the middle of something:

  - It ENDS where a sentence ends (with . ? or !). A thought can stop in the middle of a sentence,
    when the speaker pauses or goes on for 30 seconds (see Step 4), and a clip that ended there would
    cut the speaker off ("...and the second thing is"). In one real 15-minute video, 16 of 52 possible
    clips ended like that.
  - It STARTS where a sentence starts: the thought before it ended a sentence, and it does not open on
    "And", "But", "So", "Because" or "Or". In real videos, up to 15 of 32 starts came right after such a
    cut, and across 6 real videos about 3 in 10 of the other starts opened on one of those words.

  From each thought that a clip could start with, we make two clips: the shortest
  one that reaches 20 seconds, and the longest one that stays within 60 seconds.
  Nothing is judged here. Step 6 decides which clips are any good.
  The result is saved as candidates.json in the job folder.
*/
export async function findCandidates(jobId) {
  const { thoughts } = await readJobJson(jobId, "thoughts.json");
  const candidates = buildCandidates(thoughts);

  if (candidates.length === 0) {
    throw new Error(
      `There isn't enough speech in this video to make a clip: a clip needs at least ${MIN_CLIP_SECONDS} seconds.`,
    );
  }

  const result = { candidates };
  await writeJobJson(jobId, "candidates.json", result);
  return result;
}

const startsOnASentence = (thought, previousThought) =>
  (!previousThought || endsSentence(previousThought.text)) && !CONTINUATION_WORD.test(thought.text.trim());
const endsOnASentence = ({ text }) => endsSentence(text);
const anything = () => true;

// What a clip may start and end with, strictest first. The first one that gives any clips at all is used.
// Some transcripts have nothing to go by (no full stops at all, for example in a language that uses other marks, or
// every sentence opening with "and"). Then the rules are loosened a step at a time, so a video is never refused for it.
const RULES = [
  { canStart: startsOnASentence, canEnd: endsOnASentence },
  { canStart: anything, canEnd: endsOnASentence },
  { canStart: anything, canEnd: anything },
];

// Builds clips ({ start, end, opening, text }) out of thoughts ({ start, end, text }).
// "opening" is the clip's first thought. Step 6 reads its first sentence to judge how the clip starts (see openingLine.js).
export function buildCandidates(thoughts) {
  for (const { canStart, canEnd } of RULES) {
    const candidates = buildCandidatesWhere(thoughts, canStart, canEnd);
    if (candidates.length > 0) return candidates;
  }
  return [];
}

// Makes the clips from every start that `canStart(thought, thoughtBefore)` accepts, using only the
// thoughts that `canEnd(thought)` accepts as the last one.
function buildCandidatesWhere(thoughts, canStart, canEnd) {
  const candidates = [];

  for (const [firstIndex, firstThought] of thoughts.entries()) {
    if (!canStart(firstThought, thoughts[firstIndex - 1])) continue;

    // Every thought that could end a clip starting here, shortest clip first.
    const possibleEnds = [];
    for (let lastIndex = firstIndex; lastIndex < thoughts.length; lastIndex++) {
      const seconds = lengthInSeconds(firstThought.start, thoughts[lastIndex].end);
      if (seconds > MAX_CLIP_SECONDS) break;
      if (seconds >= MIN_CLIP_SECONDS && canEnd(thoughts[lastIndex])) possibleEnds.push(lastIndex);
    }
    if (possibleEnds.length === 0) continue;

    // Keep the shortest and the longest. A Set drops the repeat when they are the same clip.
    const keptEnds = new Set([possibleEnds[0], possibleEnds.at(-1)]);
    for (const lastIndex of keptEnds) {
      candidates.push({
        start: firstThought.start,
        end: thoughts[lastIndex].end,
        opening: firstThought.text,
        text: thoughts
          .slice(firstIndex, lastIndex + 1)
          .map((thought) => thought.text)
          .join(" "),
      });
    }
  }
  return candidates;
}

// Computers add decimals slightly wrong: 32.05 - 12.05 gives 19.999999999999996,
// so a clip of exactly 20 seconds could be refused. Whisper's times have at most
// 3 decimals, so rounding to the nearest millisecond gives the true length.
function lengthInSeconds(start, end) {
  return Math.round((end - start) * 1000) / 1000;
}
