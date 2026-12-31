import { isTighteningOn } from "../hook-overlay/cutClip.js";
import { planKeepRanges } from "../hook-overlay/tightenClip.js";
import { endsSentence } from "./groupIntoThoughts.js";
import { readJobJson, readJobJsonIfExists, writeJobJson } from "./jobStorage.js";

// A short is as long as its point needs: a complete 20 seconds beats a stretched 40.
const MIN_CLIP_SECONDS = 15;
const MAX_CLIP_SECONDS = 60;
// The stretch cut out of the video may be up to this many times longer than the finished short, the rest being silence. More than
// that would join parts of the video that are too far apart.
const MOST_BEFORE_TRIMMING = 1.5;

// Words that only carry on from the sentence before ("And that is why...", "So here is the next one").
// A clip that opens on one makes no sense to a viewer who has not seen what came before.
// They are the same words the AI's rubric for openings counts as "continues a previous sentence" (see rateOpenings.js).
// Whole words only, so "Sorry" and "Android" are fine. A quote or bracket in front of the word is ignored.
const CONTINUATION_WORD = /^["'“‘(]*(and|but|so|because|or)\b/i;

// A sentence does not start with a small letter, so a thought that does may still be part of the sentence before it.
// Whisper sometimes puts a full stop in the middle of one: "...were unbelievably good." / "being able to recall...".
const STARTS_SMALL = /^["'“‘(\[]*\p{Ll}/u;

/*
  Step 5: list the possible clips.

  A clip is made of whole thoughts (from Step 4) joined back to back, and it is 15 to 60 seconds long, counted after its long silences
  are trimmed away (see hook-overlay/tightenClip.js), so that the finished short is in that range.
  It has to start and end cleanly, so a viewer is not dropped into the middle of something:

  - It ENDS where a sentence ends (with . ? or !). A thought can stop in the middle of a sentence,
    when the speaker pauses or goes on for 30 seconds (see Step 4), and a clip that ended there would
    cut the speaker off ("...and the second thing is"). In one real 15-minute video, 16 of 52 possible
    clips ended like that.
  - It STARTS where a sentence starts: the thought before it ended a sentence, and it does not open on
    "And", "But", "So", "Because" or "Or". In real videos, up to 15 of 32 starts came right after such a
    cut, and across 6 real videos about 3 in 10 of the other starts opened on one of those words.
  - Neither happens at a full stop that is followed by a small letter (see STARTS_SMALL above). Many of those are real
    ends that Whisper only forgot to give a capital, but a clip that ends a sentence early is still whole, and one that
    ends halfway through a sentence is not. A transcript that never uses capitals is left as it is.

  Both lengths are of the finished short, after trimming.
  From each thought that a clip could start with, we make one clip for every place it could end between
  those two lengths. Nothing is judged here. Step 6 decides which starts are any good, and Step 7 asks the
  AI which of a start's endings makes the most complete sense (see pickTopClips.js).
  The result is saved as candidates.json in the job folder.
*/
export async function findCandidates(jobId) {
  const { thoughts } = await readJobJson(jobId, "thoughts.json");
  const words = (await readJobJsonIfExists(jobId, "transcript.json"))?.words ?? [];
  const trims = isTighteningOn() && words.length > 0;
  const candidates = buildCandidates(thoughts, trims ? { removedSeconds: (start, end) => planKeepRanges(words, start, end).removedSeconds } : {});

  if (candidates.length === 0) {
    throw new Error(
      `There isn't enough speech in this video to make a clip: a clip needs at least ${MIN_CLIP_SECONDS} seconds.`,
    );
  }

  const result = { candidates };
  await writeJobJson(jobId, "candidates.json", result);
  return result;
}

const startsSmall = (thought) => STARTS_SMALL.test(thought.text.trim());
const endsOnASentence = ({ text }) => endsSentence(text);
const anything = () => true;

// Some transcripts never use capitals, and then a small letter says nothing. This one does use them when most of the
// thoughts that follow a full stop start with one.
function usesCapitals(thoughts) {
  const afterAStop = thoughts.filter((_, index) => index > 0 && endsSentence(thoughts[index - 1].text));
  return afterAStop.filter(startsSmall).length * 2 <= afterAStop.length;
}

// Builds clips ({ start, end, opening, text }) out of thoughts ({ start, end, text }).
// "opening" is the clip's first thought. Step 6 reads its first sentence to judge how the clip starts (see openingLine.js).
// The lengths can be given, so that the tests of the other rules can use small made-up numbers.
// `removedSeconds(start, end)` says how much will be trimmed out of that stretch when the short is cut.
export function buildCandidates(thoughts, { minSeconds = MIN_CLIP_SECONDS, maxSeconds = MAX_CLIP_SECONDS, removedSeconds = () => 0 } = {}) {
  const capitals = usesCapitals(thoughts);
  // A full stop that can be trusted: the thought after it, if there is one, does not start with a small letter.
  const endsCleanly = (thought, nextThought) => endsOnASentence(thought) && !(capitals && nextThought && startsSmall(nextThought));
  const startsCleanly = (thought, previousThought) =>
    (!previousThought || endsCleanly(previousThought, thought)) && !CONTINUATION_WORD.test(thought.text.trim());

  // What a clip may start and end with, strictest first. The first one that gives any clips at all is used.
  // Some transcripts have nothing to go by (no full stops at all, for example in a language that uses other marks, or
  // every sentence opening with "and"). Then the rules are loosened a step at a time, so a video is never refused for it.
  const rules = [
    { canStart: startsCleanly, canEnd: endsCleanly },
    { canStart: anything, canEnd: endsCleanly },
    { canStart: anything, canEnd: endsOnASentence },
    { canStart: anything, canEnd: anything },
  ];

  for (const { canStart, canEnd } of rules) {
    const candidates = buildCandidatesWhere(thoughts, canStart, canEnd, { minSeconds, maxSeconds, removedSeconds });
    if (candidates.length > 0) return candidates;
  }
  return [];
}

// Makes the clips from every start that `canStart(thought, thoughtBefore)` accepts, using only the
// thoughts that `canEnd(thought, thoughtAfter)` accepts as the last one.
function buildCandidatesWhere(thoughts, canStart, canEnd, { minSeconds, maxSeconds, removedSeconds }) {
  const candidates = [];

  for (const [firstIndex, firstThought] of thoughts.entries()) {
    if (!canStart(firstThought, thoughts[firstIndex - 1])) continue;

    // Every thought that could end a clip starting here makes one clip, shortest first.
    for (let lastIndex = firstIndex; lastIndex < thoughts.length; lastIndex++) {
      const seconds = lengthInSeconds(firstThought.start, thoughts[lastIndex].end);
      if (seconds > maxSeconds * MOST_BEFORE_TRIMMING) break;
      if (seconds < minSeconds || !canEnd(thoughts[lastIndex], thoughts[lastIndex + 1])) continue;
      const finished = lengthInSeconds(removedSeconds(firstThought.start, thoughts[lastIndex].end), seconds); // what is left after trimming
      if (finished < minSeconds || finished > maxSeconds) continue;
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
