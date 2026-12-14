import { combineViralScore } from "../viral-score/combine.js";
import { BEST_SCORE } from "./askGroq.js";
import { chooseTopClips, MAX_CLIPS } from "./pickTopClips.js";

// The best hook score the AI can give.
const BEST_HOOK = BEST_SCORE;

/*
  Decides which openings the AI is asked about, and in which order, so that it is not asked
  about openings that cannot matter.

  A clip's viral score is half the AI's score for its opening (its hook) and half what is measured
  in the clip. The measured half is known before the AI is asked anything. So every start has a
  ceiling: the score its best clip would get if the AI gave its opening a perfect 10.

  1. The starts are taken in order of their ceiling, highest first, a few at a time (a batch).
  2. After each batch we know the 5th best score of all the clips so far (the clips of the top 5
     that don't overlap, see pickTopClips.js).
  3. When the next start's ceiling is below that score, none of the starts left can get a clip into
     the top 5, whatever the AI would say. We stop, and the top 5 is the same as if every opening
     had been judged. (A tie is not enough to stop: a perfect hook can win a tie.)

  `starts` are { start, opening, clips: [{ start, end, signalScores }] }, where signalScores are the
  five measured scores of that clip (see features/viral-score).
  `judge(batch)` asks the AI about the openings of a batch of starts (at most `batchSize`) in one go, and gives
  back their hook scores, 1 to 10, in the same order. One question for several openings is much cheaper
  against Groq's free limit than one question each. The price: a batch is built from the starts that are worth
  asking about when it begins, and the 5th best score is only updated once the whole batch is answered, so a
  batch can hold a few openings that turn out not to matter. The top 5 is the same either way.
  At most `maxJudged` openings are judged, however many are left, so the wait has an end.

  Gives back the judged openings, { start, opening, score }, in time order.
  onProgress({ done, total }) is called after each batch. `total` is the number judged so far plus
  the number still worth asking about, so it only gets smaller as the top 5 firms up.
*/
export async function judgeMostPromisingFirst(starts, { judge, maxJudged, batchSize = 1, onProgress }) {
  const queue = starts
    .map((item) => ({ ...item, ceiling: bestScoreOf(item.clips, BEST_HOOK) }))
    .sort((a, b) => b.ceiling - a.ceiling || a.start - b.start);

  const openings = [];
  const scoredClips = [];
  let scoreToBeat = -Infinity; // the 5th best clip score so far; unknown until there are 5 clips that don't overlap

  while (queue.length > 0 && openings.length < maxJudged && queue[0].ceiling >= scoreToBeat) {
    const batch = [];
    while (
      batch.length < batchSize &&
      openings.length + batch.length < maxJudged &&
      queue.length > 0 &&
      queue[0].ceiling >= scoreToBeat
    ) {
      batch.push(queue.shift());
    }

    const hooks = await judge(batch);
    if (hooks.length !== batch.length) {
      throw new Error(`The AI gave ${hooks.length} scores for ${batch.length} openings.`);
    }

    for (const [index, next] of batch.entries()) {
      const hook = hooks[index];
      openings.push({ start: next.start, opening: next.opening, score: hook });
      scoredClips.push(
        ...next.clips.map(({ start, end, signalScores }) => ({
          start,
          end,
          hook,
          viralScore: combineViralScore({ aiScore: hook, signalScores }),
        })),
      );
    }

    const top = chooseTopClips(scoredClips);
    scoreToBeat = top.length === MAX_CLIPS ? top.at(-1).viralScore : -Infinity;
    const stillWorthAsking = queue.filter(({ ceiling }) => ceiling >= scoreToBeat).length;
    await onProgress?.({ done: openings.length, total: Math.min(maxJudged, openings.length + stillWorthAsking) });
  }

  return openings.sort((a, b) => a.start - b.start);
}

// The best viral score any of these clips could get with the given hook.
export function bestScoreOf(clips, hook) {
  return Math.max(...clips.map(({ signalScores }) => combineViralScore({ aiScore: hook, signalScores })));
}
