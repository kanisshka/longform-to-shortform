import { askOllama, checkScore, SCORE_SCHEMA } from "./askOllama.js";
import { readJobJson, writeJobJson } from "./jobStorage.js";
import { spreadEvenly } from "./spreadEvenly.js";

// Judging an opening takes about 2 seconds. A long video has too many openings to judge
// them all in a reasonable time, so then we judge an even spread of this many.
const MAX_OPENINGS = 150;

const SYSTEM_PROMPT = "You judge opening lines of short vertical videos (TikTok, Reels, Shorts).";

// Example lines make the small AI score far more sensibly (tested: it ranked clearly strong
// openings above clearly weak ones 91% of the time, against 40-64% without examples).
// The instructions come first and the opening line comes last. That way the AI only has to
// read the opening itself again for each question, which makes this much faster.
const INSTRUCTIONS = `You rate the opening line of a short vertical video. The viewer knows nothing about the rest of the video.

Rate from 1 to 10:
9-10: a bold claim, a surprising fact, a strong question, or the start of a story. It makes you want to hear the rest.
6-8: clear and interesting on its own, but not gripping.
3-5: generic or vague. The viewer would not care yet.
1-2: swipe away. A greeting, a thank-you, a goodbye, filler, or a sentence that only continues a previous one (it starts with and, but, so, because or or, or it refers to something not said yet).

Examples:
"Thank you so much for watching, see you next week." -> 1
"And that is exactly why it matters." -> 2
"Here are some tips for staying focused." -> 4
"Most people quit in week two, and here is why." -> 9
"I lost twenty pounds without going to the gym, and it started with one boring rule." -> 10`;

const ANSWER_SCHEMA = {
  type: "object",
  properties: { score: SCORE_SCHEMA },
  required: ["score"],
};

/*
  Step 6, quick round: judge how strongly each possible opening line grabs attention.

  1. Every start in candidates.json has an opening line (its first thought). The AI
     judges each opening on its own and gives it a score from 1 to 10.
  2. The scores are saved as openings.json in the job folder. The full round
     (rateClips.js) then spends its time only on the clips with the best openings.

  onProgress({ done, total }) is called after each opening, so a screen can show progress.
  We wait for it to finish before judging the next opening, so progress updates stay in order.
*/
export async function rateOpenings(jobId, { onProgress } = {}) {
  const { candidates } = await readJobJson(jobId, "candidates.json");
  const openingsToJudge = spreadEvenly(listOpenings(candidates), MAX_OPENINGS);

  const openings = [];
  for (const { start, opening } of openingsToJudge) {
    const answer = await askOllama({
      system: SYSTEM_PROMPT,
      user: `${INSTRUCTIONS}\n\nOpening line: "${opening}"\nAnswer with JSON: {"score": a whole number from 1 to 10}`,
      schema: ANSWER_SCHEMA,
      maxTokens: 30,
    });
    openings.push({ start, opening, score: checkScore(answer.score) });
    await onProgress?.({ done: openings.length, total: openingsToJudge.length });
  }

  const result = { openings };
  await writeJobJson(jobId, "openings.json", result);
  return result;
}

// Each start time once, in time order, with its opening line.
// (A start has up to two clips, and both have the same opening.)
export function listOpenings(candidates) {
  const openingByStart = new Map(candidates.map(({ start, opening }) => [start, opening]));
  return [...openingByStart].map(([start, opening]) => ({ start, opening }));
}
