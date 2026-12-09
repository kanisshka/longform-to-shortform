import { askOllama, checkScore, SCORE_SCHEMA } from "./askOllama.js";
import { chooseBestStarts, howManyStartsToRate } from "./chooseStarts.js";
import { readJobJson, writeJobJson } from "./jobStorage.js";

const SYSTEM_PROMPT =
  "You are an editor who picks the best moments of long videos to turn into short vertical videos (TikTok, Reels, Shorts).";

// Each question has a scale that says what a high and a low score look like, plus made-up
// examples. Without them the small AI gives almost every clip the same scores.
// The instructions come first and the excerpt comes last, which makes the AI faster.
const INSTRUCTIONS = `Rate an excerpt from a video transcript, to decide whether it would work as a short vertical video. The viewer has not seen the rest of the video.

Give three scores from 1 to 10. Be strict: 9-10 is excellent and rare, 7-8 is good, 4-6 is mediocre, 1-3 is poor.

standalone: can a stranger follow the excerpt without the rest of the video?
  9-10: one clear topic, easy to follow from start to end.
  1-3: starts mid-thought (for example with And, But or So, or pointing back to something not explained), or jumps between unrelated topics.
value: is it interesting, useful, funny or emotional?
  9-10: a fresh, specific insight, story or surprising fact that the viewer will remember.
  7-8: useful advice or a clear point, but a common one.
  4-6: generic or vague.
  1-3: nothing worth keeping.
ending: judge the last sentence of the excerpt. Does the excerpt end on a complete point?
  9-10: the last sentence finishes the idea, with a conclusion or a punchline.
  1-3: the last sentence is cut off, says goodbye, asks the viewer to comment or subscribe, or only introduces what comes next (a new tip, habit or topic).

Weak endings (1-3): "...so here is the next tip." / "...but first, let us talk about the budget." / "...thanks for watching, and subscribe for more." / "...and the second thing you need to know is"
Strong endings (8-10): "...and that is why I never skip breakfast." / "...so the lesson is simple: start small and keep going."
Weak starts (1-3): "And that is exactly why it matters." / "So, as I said before," / "Another thing that helps is cold water."
Strong starts (8-10): "Most people quit in week two, and here is why." / "Sleep matters more than most people think."

Also write:
title: a catchy title of at most 8 words, about the specific idea in this excerpt.
reason: one sentence of at most 25 words, in your own words, about what the speaker actually says. Name a specific phrase or idea from the excerpt and say why it works, or what is missing. Do not repeat these instructions. Example: The "week two" statistic is surprising, and the clip ends with a clear fix.`;

const ANSWER_SCHEMA = {
  type: "object",
  properties: {
    standalone: SCORE_SCHEMA,
    value: SCORE_SCHEMA,
    ending: SCORE_SCHEMA,
    title: { type: "string" },
    reason: { type: "string" },
  },
  required: ["standalone", "value", "ending", "title", "reason"],
};

/*
  Step 6, full round: rate the clips that start with the best openings.

  1. The quick round (openings.json) scored every opening. We keep the starts with the
     best openings. How many depends on the video's length (see chooseStarts.js).
  2. Each clip that starts there goes to the AI. It scores three things from 1 to 10:
     whether the clip makes sense on its own, its value, and its ending.
     It also writes a short title and a one-line reason.
  3. The fourth question, the hook, was already answered by the quick round: the clip
     takes the score of its opening.
  4. Our code combines the four scores into one, and everything is saved as
     ratings.json in the job folder.

  onProgress({ done, total }) is called after each clip, so a screen can show progress.
  We wait for it to finish before rating the next clip, so progress updates stay in order.
*/
export async function rateClips(jobId, { onProgress } = {}) {
  const { candidates } = await readJobJson(jobId, "candidates.json");
  const { openings } = await readJobJson(jobId, "openings.json");
  const { durationSeconds } = await readJobJson(jobId, "audio.json");

  const bestStarts = chooseBestStarts(openings, howManyStartsToRate(durationSeconds));
  const startTimes = new Set(bestStarts.map(({ start }) => start));
  const clipsToRate = candidates.filter(({ start }) => startTimes.has(start));
  const hookByStart = new Map(openings.map(({ start, score }) => [start, score]));

  const ratings = [];
  for (const clip of clipsToRate) {
    const { standalone, value, ending, title, reason } = await askAboutClip(clip.text);
    const hook = hookByStart.get(clip.start);
    ratings.push({
      start: clip.start,
      end: clip.end,
      hook,
      standalone,
      value,
      ending,
      score: combineScores({ hook, standalone, value, ending }),
      title,
      reason,
    });
    await onProgress?.({ done: ratings.length, total: clipsToRate.length });
  }

  const result = { ratings };
  await writeJobJson(jobId, "ratings.json", result);
  return result;
}

// The clip's one score: the average of the four, to one decimal.
export function combineScores({ hook, standalone, value, ending }) {
  return Math.round(((hook + standalone + value + ending) / 4) * 10) / 10;
}

// Asks the AI about one clip's text. Returns three scores, a title and a reason.
async function askAboutClip(text) {
  const answer = await askOllama({
    system: SYSTEM_PROMPT,
    user: `${INSTRUCTIONS}\n\nExcerpt:\n${text}`,
    schema: ANSWER_SCHEMA,
    maxTokens: 250,
  });

  return {
    standalone: checkScore(answer.standalone),
    value: checkScore(answer.value),
    ending: checkScore(answer.ending),
    title: answer.title.trim(),
    reason: answer.reason.trim(),
  };
}
