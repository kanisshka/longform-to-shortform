import { readJobJson, writeJobJson } from "./jobStorage.js";

const MIN_CLIP_SECONDS = 20;
const MAX_CLIP_SECONDS = 60;

/*
  Step 5: list the possible clips.

  A clip is made of whole thoughts (from Step 4) joined back to back. So it always
  starts and ends on a thought boundary, never in the middle of a sentence, and it
  is 20 to 60 seconds long.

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

// Builds clips ({ start, end, opening, text }) out of thoughts ({ start, end, text }).
// "opening" is the clip's first thought: Step 6 reads it to judge how the clip starts.
export function buildCandidates(thoughts) {
  const candidates = [];

  for (const [firstIndex, firstThought] of thoughts.entries()) {
    // Every thought that could end a clip starting here, shortest clip first.
    const possibleEnds = [];
    for (let lastIndex = firstIndex; lastIndex < thoughts.length; lastIndex++) {
      const seconds = lengthInSeconds(firstThought.start, thoughts[lastIndex].end);
      if (seconds > MAX_CLIP_SECONDS) break;
      if (seconds >= MIN_CLIP_SECONDS) possibleEnds.push(lastIndex);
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
