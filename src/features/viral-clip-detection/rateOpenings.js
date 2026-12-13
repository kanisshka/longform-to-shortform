import { analyzeClips } from "../viral-score/computeViralScores.js";
import { askOllama, checkScore, SCORE_SCHEMA } from "./askOllama.js";
import { judgeMostPromisingFirst } from "./judgeOpenings.js";
import { readJobJson, writeJobJson } from "./jobStorage.js";
import { narrowStarts } from "./narrowStarts.js";
import { openingLine } from "./openingLine.js";

// Judging an opening takes the AI 1 to 3 seconds, so there is a limit on how many we ask about,
// however long the video is. The most promising openings come first (see judgeOpenings.js).
// It was 150 until 2026-12-13: a 15 minute video with 855 starts took about 8 minutes. With the
// starts narrowed first (narrowStarts.js) 50 is enough: 15 minutes leave room for about 15
// separate clips and we only need 5.
const MAX_OPENINGS = 50;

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
  Step 6, quick round: judge how strongly a clip's opening line grabs attention.

  1. Every start in candidates.json has an opening line: the first sentence of its first thought (see
     openingLine.js). The AI judges an opening on its own and gives it a score from 1 to 10.
  2. Junk openings are dropped and only one start per 30 seconds is kept (see narrowStarts.js).
     It does not judge all of those either. A clip's score is half this hook score and half what is
     measured in the clip, and the measured half is known up front. The openings are taken
     most promising first, and we stop when no opening left could get a clip into the top 5
     (see judgeOpenings.js). That gives the same top 5 as judging everything, with fewer questions
     to the AI.
  3. The judged openings are saved as openings.json in the job folder. The full round
     (rateClips.js) then scores the clips of those openings.

  onProgress({ done, total }) is called after each opening, so a screen can show progress.
  We wait for it to finish before judging the next opening, so progress updates stay in order.
*/
export async function rateOpenings(jobId, { onProgress } = {}) {
  const { candidates } = await readJobJson(jobId, "candidates.json");
  const starts = narrowStarts(await listStarts(jobId, candidates));

  const openings = await judgeMostPromisingFirst(starts, {
    judge: ({ opening }) => askAboutOpening(opening),
    maxJudged: MAX_OPENINGS,
    onProgress,
  });

  const result = { openings };
  await writeJobJson(jobId, "openings.json", result);
  return result;
}

// Asks the AI how well one opening line hooks. Returns a whole number from 1 to 10.
export async function askAboutOpening(opening) {
  const answer = await askOllama({
    system: SYSTEM_PROMPT,
    user: `${INSTRUCTIONS}\n\nOpening line: "${opening}"\nAnswer with JSON: {"score": a whole number from 1 to 10}`,
    schema: ANSWER_SCHEMA,
    maxTokens: 30,
  });
  return checkScore(answer.score);
}

// Each start once, in time order, with its opening line and its clips. The opening line is what the AI
// will read, so openings.json shows exactly what each score was given for. A start has up to two clips
// (both have the same opening). Each clip comes with its five measured scores (see features/viral-score).
export async function listStarts(jobId, candidates) {
  // The hook is not known yet and does not matter here: only the measured signals are used.
  const analyses = await analyzeClips(
    jobId,
    candidates.map(({ start, end }) => ({ start, end, hook: SCORE_SCHEMA.maximum })),
  );

  const startsByTime = new Map();
  for (const [index, { start, end, opening }] of candidates.entries()) {
    if (!startsByTime.has(start)) startsByTime.set(start, { start, opening: openingLine(opening), clips: [] });
    startsByTime.get(start).clips.push({ start, end, signalScores: analyses[index].signals.map(({ score }) => score) });
  }
  return [...startsByTime.values()].sort((a, b) => a.start - b.start);
}
