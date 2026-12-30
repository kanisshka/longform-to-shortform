import { getJobLimits } from "../plans/planLimits.js";
import { analyzeClips } from "../viral-score/computeViralScores.js";
import { askGroq, BEST_SCORE, checkScore, UnusableAnswerError } from "./askGroq.js";
import { isGroqUnavailable } from "./groqRequest.js";
import { judgeMostPromisingFirst } from "./judgeOpenings.js";
import { readJobJson, writeJobJson } from "./jobStorage.js";
import { narrowStarts } from "./narrowStarts.js";
import { openingLine } from "./openingLine.js";
import { scoreOpeningsWithRules } from "./withoutAI.js";

// The most openings we ask about, however long the video is. The most promising openings come first
// (see judgeOpenings.js). It was 150 until 2026-12-13, when the local AI needed 1 to 3 seconds per opening and
// a 15 minute video with 855 starts took about 8 minutes. With the starts narrowed first (narrowStarts.js) 50
// is enough: 15 minutes leave room for about 15 separate clips and we only need 5. It is kept now that the AI is
// fast, because every opening also costs a clip to be measured (rateClips.js) and some of Groq's free limit.
const MAX_OPENINGS = 50;

// Openings are scored 10 to a question. Every question repeats the same instructions (about 300 tokens), and
// Groq's free plan counts tokens. Measured on 2026-12-14: one question with 10 openings used 643 tokens, while
// one question per opening would repeat the instructions 10 times (about 340 tokens each, 3,400 in all).
const OPENINGS_PER_QUESTION = 10;

const SYSTEM_PROMPT = "You judge opening lines of short vertical videos (TikTok, Reels, Shorts).";

// Example lines make the AI score far more sensibly (with the small local AI this app used before, they raised
// how often it ranked clearly strong openings above clearly weak ones from 40-64% to 91%).
// The instructions come first and the opening lines come last.
const INSTRUCTIONS = `You rate opening lines of short vertical videos. Each line is the first sentence of a different video. The viewer knows nothing about the rest of the video. Rate each line on its own, not against the other lines.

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

/*
  Step 6, quick round: judge how strongly a clip's opening line grabs attention.

  1. Every start in candidates.json has an opening line: the first sentence of its first thought (see
     openingLine.js). The AI judges an opening on its own and gives it a score from 1 to 10.
  2. Junk openings are dropped and only one start per 30 seconds is kept (see narrowStarts.js).
     It does not judge all of those either. A clip's score is half this hook score and half what is
     measured in the clip, and the measured half is known up front. The openings are taken
     most promising first, 10 at a time, and we stop when no opening left could get a clip into the top 5
     (see judgeOpenings.js). That gives the same top 5 as judging everything, with fewer questions
     to the AI.
  3. The judged openings are saved as openings.json in the job folder. The full round
     (rateClips.js) then scores the clips of those openings.

  When the AI cannot be used for now (Groq's free limit is used up, or there is no connection) at any point of
  this, the whole round is done again with simple rules instead (see withoutAI.js), so that all the openings are
  scored the same way, and every opening in openings.json says so with `by: "rules"`.

  onProgress({ done, total }) is called after each question, so a screen can show progress.
  We wait for it to finish before judging the next openings, so progress updates stay in order.
*/
export async function rateOpenings(jobId, { onProgress } = {}) {
  const { candidates } = await readJobJson(jobId, "candidates.json");
  const starts = narrowStarts(await listStarts(jobId, candidates));
  const { maxShortsPerVideo } = await getJobLimits(jobId); // openings that cannot get a clip into these places are not asked about

  // `scoreLines` takes a list of opening lines and gives back their scores, in the same order.
  const judgeWith = (scoreLines) =>
    judgeMostPromisingFirst(starts, {
      judge: (batch) => scoreLines(batch.map(({ opening }) => opening)),
      maxJudged: MAX_OPENINGS,
      maxClips: maxShortsPerVideo,
      batchSize: OPENINGS_PER_QUESTION,
      onProgress,
    });

  let openings;
  try {
    openings = await judgeWith(askAboutOpenings);
  } catch (error) {
    if (!isGroqUnavailable(error)) throw error;
    console.warn(`The AI could not be used, so the openings are scored by simple rules instead: ${error.message}`);
    openings = (await judgeWith(scoreOpeningsWithRules)).map((opening) => ({ ...opening, by: "rules" }));
  }

  const result = { openings };
  await writeJobJson(jobId, "openings.json", result);
  return result;
}

/*
  Asks the AI how well each of these opening lines hooks, all in one question.
  Gives back a list of whole numbers from 1 to 10, one per line, in the same order.

  If the answer to the whole list cannot be used even after asking again (see askGroq.js), the lines are asked
  about one at a time, which is slower but simpler for the AI. If that fails too, it is an error.
*/
export async function askAboutOpenings(openings) {
  try {
    return await askForScores(openings);
  } catch (error) {
    if (!(error instanceof UnusableAnswerError) || openings.length === 1) throw error;
    const scores = [];
    for (const opening of openings) scores.push(...(await askForScores([opening])));
    return scores;
  }
}

function askForScores(openings) {
  // Each line is written as JSON text, so quotes inside an opening cannot be mistaken for the end of the line.
  const lines = openings.map((opening, index) => `${index + 1}. ${JSON.stringify(opening)}`).join("\n");
  return askGroq({
    system: SYSTEM_PROMPT,
    user: `${INSTRUCTIONS}\n\nOpening lines:\n${lines}\n\nAnswer with JSON: {"scores": [one whole number from 1 to ${BEST_SCORE} for each line, in the same order]}`,
    maxTokens: 300 + 30 * openings.length, // the gpt-oss models also spend tokens thinking before they answer
    check: (answer) => checkScores(answer, openings.length),
  });
}

// The answer must be { scores: [...] } with exactly one whole number from 1 to 10 for every line.
function checkScores(answer, lineCount) {
  if (!Array.isArray(answer?.scores)) throw new Error('The answer has no list called "scores".');
  if (answer.scores.length !== lineCount) {
    throw new Error(`The list has ${answer.scores.length} scores, but there are ${lineCount} lines.`);
  }
  return answer.scores.map(checkScore);
}

// Each start once, in time order, with its opening line and its clips. The opening line is what the AI
// will read, so openings.json shows exactly what each score was given for. A start has up to two clips
// (both have the same opening). Each clip comes with its five measured scores (see features/viral-score).
export async function listStarts(jobId, candidates) {
  // The hook is not known yet and does not matter here: only the measured signals are used.
  const analyses = await analyzeClips(
    jobId,
    candidates.map(({ start, end }) => ({ start, end, hook: BEST_SCORE })),
  );

  const startsByTime = new Map();
  for (const [index, { start, end, opening }] of candidates.entries()) {
    if (!startsByTime.has(start)) startsByTime.set(start, { start, opening: openingLine(opening), clips: [] });
    startsByTime.get(start).clips.push({ start, end, signalScores: analyses[index].signals.map(({ score }) => score) });
  }
  return [...startsByTime.values()].sort((a, b) => a.start - b.start);
}
