import { askGroq } from "./askGroq.js";
import { isGroqUnavailable } from "./groqRequest.js";
import { titleWithoutAI } from "./withoutAI.js";

const SYSTEM_PROMPT =
  "You are an editor who picks the best moments of long videos to turn into short vertical videos (TikTok, Reels, Shorts).";

// The instructions come first and the excerpt comes last. "In your own words ... Do not repeat these instructions"
// and the one example are there because without them the small local AI this app used before echoed the
// instructions into its reasons.
const INSTRUCTIONS = `Below is an excerpt from a video transcript that will be turned into a short vertical video. The viewer has not seen the rest of the video.

The marks [1], [2], [3] and so on show every place where the short can end. First choose the ending that makes the most complete sense: where the point, answer or story is finished. Do not run on just to make the short longer: when an earlier ending is already complete, choose it. Everything below is about the short from the start of the excerpt up to the ending you chose.

Write:
title: a catchy title of at most 8 words, about the specific idea in this short.
reason: one sentence of at most 25 words, in your own words, about what the speaker actually says. Name a specific phrase or idea from the excerpt and say why it holds a viewer's attention. Do not repeat these instructions. Example: The "week two" statistic is surprising, and it leads straight into a practical fix.

Then judge the short as a video on its own. Be strict.
clearStart: false if a viewer cannot follow the opening without the video before it, for example it points back at "this step", "that thing" or a person or list that was never introduced.
completeEnding: false only if even the best ending stops before the point is made: on a question that is not answered, partway through a story, a list or steps, or just as a new topic begins. What comes next, when it is given, helps you tell. It is not part of the short.
promo: true if it is mainly an introduction, an advert, or a plug for a product, course or event.`;

const ANSWER_FORMAT = 'Answer with JSON: {"ending": the number of the mark you chose, "title": "...", "reason": "...", "clearStart": true or false, "completeEnding": true or false, "promo": true or false}';

/*
  Asks the AI where a clip should end, for a title and a one-line reason, and whether the clip makes sense on its own.
  `parts` is the clip's text cut at every place it could end: the text up to the first ending, then what each later
  ending adds. `after` is what is said after the last one, so the AI can tell whether the clip stops before its point.

  This is the only thing the AI does for a clip after the quick round, and only for clips good enough to be offered.
  Gives back { title, reason }, `ending` (1 for the first part, 2 for the second...) when the AI chose one, and `problem` when the clip should be left out: "promo" (an advert or an
  introduction), "start" (its opening needs what was said before) or "end" (it stops before its point is made).

  When the AI cannot be used for now (Groq's free limit is used up, or there is no connection), the title is
  the first words of the clip and the reason says that the AI was not available (see withoutAI.js). Nothing can be
  judged then, so there is no `problem`.
*/
export async function writeClipTitle(parts, after = "") {
  const excerpt = parts.map((part, index) => `${part} [${index + 1}]`).join(" ");
  const next = after ? `\n\nWhat comes next in the video (not part of the short):\n${after}` : "";
  try {
    return await askGroq({
      system: SYSTEM_PROMPT,
      user: `${INSTRUCTIONS}\n\nExcerpt:\n${excerpt}${next}\n\n${ANSWER_FORMAT}`,
      maxTokens: 1000, // the gpt-oss models also spend tokens thinking before they answer
      check: checkTitle,
    });
  } catch (error) {
    if (!isGroqUnavailable(error)) throw error;
    console.warn(`The AI could not be used, so the title is taken from the clip's first words: ${error.message}`);
    return titleWithoutAI(parts.join(" "));
  }
}

// The answer must have a title and a reason, both text with something in them. Gives them back without extra spaces.
// A verdict that is missing or unclear counts in the clip's favour.
function checkTitle(answer) {
  const title = typeof answer?.title === "string" ? answer.title.trim() : "";
  const reason = typeof answer?.reason === "string" ? answer.reason.trim() : "";
  if (!title || !reason) throw new Error('The answer needs a "title" and a "reason", both with text in them.');
  const is = (value, wanted) => value === wanted || value === String(wanted);
  const problem = is(answer.promo, true) ? "promo" : is(answer.clearStart, false) ? "start" : is(answer.completeEnding, false) ? "end" : null;
  const ending = Number(answer.ending);
  return { title, reason, ...(Number.isInteger(ending) && ending > 0 && { ending }), ...(problem && { problem }) };
}
