import { getClipText } from "../hook-overlay/hookText.js";
import { getHooksFileName } from "../hook-overlay/writeHooks.js";
import { askGroq, UnusableAnswerError } from "../viral-clip-detection/askGroq.js";
import { isGroqUnavailable } from "../viral-clip-detection/groqRequest.js";
import { readJobJson, readJobJsonIfExists, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { explainWithoutAI } from "./explainWithoutAI.js";

/*
  "Why this short": a plain explanation of why a clip was picked and how good it is, for the person who has to decide whether to post it.
    - score: the viral score the clip got when it was found (0 to 100),
    - verdict: one sentence that sums it up,
    - hook / middle / ending: does the hook make sense, does the middle deliver on it, does the ending pay it off,
    - engaging: what keeps a viewer watching,
    - improve: what could be better.
  The AI (see askGroq.js) reads the words of the clip and writes it. When the AI cannot be used for now, a basic explanation is built from the
  clip's own numbers and words (explainWithoutAI.js), so the button always works. The result is saved in why-<rank>.json. An answer from the
  AI is used again until the hook that is drawn changes. A basic one is not: opening the page again asks the AI again.
*/
export const getInsightFileName = (rank) => `why-${rank}.json`;

const SYSTEM_PROMPT = "You are a short-form video editor who explains, honestly and simply, why a clip will or will not hold viewers on TikTok, Reels and Shorts.";

const INSTRUCTIONS = `Below are the words spoken in a short vertical video, the hook line shown on its cover, and the reason it was picked. Judge the clip for the person who has to decide whether to post it.

Rules:
- Only talk about what is really in the words below. Never invent facts, quotes or numbers.
- Plain, short sentences. No jargon, no emoji, no praise that could be said about any video.
- hook: does the hook line match what the clip is about, and would it make a viewer stay? Say what is strong or weak about it.
- middle: how the middle part builds on the hook (does it deliver, drag, or wander?).
- ending: whether the end pays off the promise of the hook, and whether it stops at a good place.
- engaging: 2 to 4 short points on what keeps a viewer watching.
- improve: 1 to 3 concrete things that would make it better (for example a sharper hook line, a cut, a different start). If nothing is needed, say so.
- verdict: one sentence, for example "Post it: a clear question, a real answer, and it ends on its strongest line."
- Each of hook, middle and ending is { "rating": "strong" | "ok" | "weak", "text": "1 to 2 sentences" }.`;

const ANSWER_FORMAT =
  'Answer with JSON: {"verdict": "...", "hook": {"rating": "strong", "text": "..."}, "middle": {"rating": "ok", "text": "..."}, "ending": {"rating": "ok", "text": "..."}, "engaging": ["..."], "improve": ["..."]}';

const RATINGS = ["strong", "ok", "weak"];
const isPart = (part) => part && RATINGS.includes(part.rating) && typeof part.text === "string" && part.text.trim();
const isList = (list) => Array.isArray(list) && list.length > 0 && list.every((item) => typeof item === "string" && item.trim());

// The answer must have every part, written as text. What is wrong is said in one sentence, so the AI can fix it.
function checkAnswer(answer) {
  if (typeof answer?.verdict !== "string" || !answer.verdict.trim()) throw new Error('"verdict" needs a sentence.');
  for (const name of ["hook", "middle", "ending"]) {
    if (!isPart(answer[name])) throw new Error(`"${name}" needs a "rating" (strong, ok or weak) and a "text".`);
  }
  if (!isList(answer.engaging)) throw new Error('"engaging" needs a list of short points.');
  if (!isList(answer.improve)) throw new Error('"improve" needs a list of short points.');
  return answer;
}

function tidy(answer) {
  const part = ({ rating, text }) => ({ rating, text: text.trim() });
  return {
    verdict: answer.verdict.trim(),
    hook: part(answer.hook),
    middle: part(answer.middle),
    ending: part(answer.ending),
    engaging: answer.engaging.map((point) => point.trim()).slice(0, 4),
    improve: answer.improve.map((point) => point.trim()).slice(0, 3),
  };
}

// The explanation for one clip: the saved AI answer when the hook is the same, else made now (and saved).
export async function explainClip(jobId, rank) {
  const { clips } = await readJobJson(jobId, "clips.json");
  const clip = clips.find((candidate) => candidate.rank === rank);
  if (!clip) throw new Error(`This video has no clip number ${rank}.`);
  const written = await readJobJsonIfExists(jobId, getHooksFileName(rank));
  const hookText = written ? (written.hooks[written.chosen] ?? "") : "";

  const saved = await readJobJsonIfExists(jobId, getInsightFileName(rank));
  if (saved && saved.hookText === hookText && saved.source !== "basic") return saved;

  const transcript = await readJobJsonIfExists(jobId, "transcript.json");
  const clipText = getClipText(transcript?.segments ?? [], clip.start, clip.end);
  const base = { score: clip.viralScore ?? null, title: clip.title, seconds: Math.round(clip.end - clip.start), hookText, reason: clip.reason ?? "" };

  let explained;
  let source = "ai";
  try {
    const answer = await askGroq({
      system: SYSTEM_PROMPT,
      user: `${INSTRUCTIONS}\n\nHook line on the cover: ${hookText || "(none)"}\nWhy it was picked: ${base.reason}\nLength: ${base.seconds} seconds\n\nWords spoken:\n${clipText}\n\n${ANSWER_FORMAT}`,
      maxTokens: 900,
      check: checkAnswer,
    });
    explained = tidy(answer);
  } catch (error) {
    if (!isGroqUnavailable(error) && !(error instanceof UnusableAnswerError)) throw error;
    console.warn(`The AI could not be used, so the explanation is a basic one: ${error.message}`);
    explained = explainWithoutAI({ ...base, clipText });
    source = "basic";
  }

  const result = { ...base, ...explained, source };
  await writeJobJson(jobId, getInsightFileName(rank), result);
  return result;
}
