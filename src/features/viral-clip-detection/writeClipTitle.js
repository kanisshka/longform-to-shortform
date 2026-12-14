import { askGroq } from "./askGroq.js";
import { isGroqUnavailable } from "./groqRequest.js";
import { titleWithoutAI } from "./withoutAI.js";

const SYSTEM_PROMPT =
  "You are an editor who picks the best moments of long videos to turn into short vertical videos (TikTok, Reels, Shorts).";

// The instructions come first and the excerpt comes last. "In your own words ... Do not repeat these instructions"
// and the one example are there because without them the small local AI this app used before echoed the
// instructions into its reasons.
const INSTRUCTIONS = `Below is an excerpt from a video transcript that was picked as a short vertical video. The viewer has not seen the rest of the video.

Write:
title: a catchy title of at most 8 words, about the specific idea in this excerpt.
reason: one sentence of at most 25 words, in your own words, about what the speaker actually says. Name a specific phrase or idea from the excerpt and say why it holds a viewer's attention. Do not repeat these instructions. Example: The "week two" statistic is surprising, and it leads straight into a practical fix.`;

const ANSWER_FORMAT = 'Answer with JSON: {"title": "...", "reason": "..."}';

/*
  Asks the AI for a title and a one-line reason for one clip's text.

  This is the only thing the AI does for a clip after the quick round. Whether a clip is good is
  decided by code (see rateClips.js), so only the 5 clips that made the top get a title. Before 2026-12-10 the AI
  also scored every candidate clip, which took about 9 seconds per clip and 3 to 4 minutes in all.

  When the AI cannot be used for now (Groq's free limit is used up, or there is no connection), the title is
  the first words of the clip and the reason says that the AI was not available (see withoutAI.js).
*/
export async function writeClipTitle(text) {
  try {
    return await askGroq({
      system: SYSTEM_PROMPT,
      user: `${INSTRUCTIONS}\n\nExcerpt:\n${text}\n\n${ANSWER_FORMAT}`,
      maxTokens: 400, // the gpt-oss models also spend tokens thinking before they answer
      check: checkTitle,
    });
  } catch (error) {
    if (!isGroqUnavailable(error)) throw error;
    console.warn(`The AI could not be used, so the title is taken from the clip's first words: ${error.message}`);
    return titleWithoutAI(text);
  }
}

// The answer must be { title, reason }, both text with something in them. Gives them back without extra spaces.
function checkTitle(answer) {
  const title = typeof answer?.title === "string" ? answer.title.trim() : "";
  const reason = typeof answer?.reason === "string" ? answer.reason.trim() : "";
  if (!title || !reason) throw new Error('The answer needs a "title" and a "reason", both with text in them.');
  return { title, reason };
}
