import { askOllama } from "./askOllama.js";

const SYSTEM_PROMPT =
  "You are an editor who picks the best moments of long videos to turn into short vertical videos (TikTok, Reels, Shorts).";

// The instructions come first and the excerpt comes last, which makes the AI faster
// (it can reuse what it already read of the instructions).
// "In your own words ... Do not repeat these instructions" and the one example are there because
// without them the small AI echoed the instructions into its reasons.
const INSTRUCTIONS = `Below is an excerpt from a video transcript that was picked as a short vertical video. The viewer has not seen the rest of the video.

Write:
title: a catchy title of at most 8 words, about the specific idea in this excerpt.
reason: one sentence of at most 25 words, in your own words, about what the speaker actually says. Name a specific phrase or idea from the excerpt and say why it holds a viewer's attention. Do not repeat these instructions. Example: The "week two" statistic is surprising, and it leads straight into a practical fix.`;

const ANSWER_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    reason: { type: "string" },
  },
  required: ["title", "reason"],
};

/*
  Asks the AI for a title and a one-line reason for one clip's text.

  This is the only thing the AI does for a clip after the quick round. Whether a clip is good is
  decided by code (see rateClips.js), so only the 5 clips that made the top get a title. In a full run
  that takes 30 to 40 seconds for the 5 (the first call is slower, because the AI has just been
  working on other instructions). Before 2026-12-10 the AI also scored every candidate clip, which
  took about 9 seconds per clip and 3 to 4 minutes in all.
*/
export async function writeClipTitle(text) {
  const answer = await askOllama({
    system: SYSTEM_PROMPT,
    user: `${INSTRUCTIONS}\n\nExcerpt:\n${text}`,
    schema: ANSWER_SCHEMA,
    maxTokens: 150,
  });

  return { title: answer.title.trim(), reason: answer.reason.trim() };
}
