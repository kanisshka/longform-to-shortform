import { askOllama } from "../viral-clip-detection/askOllama.js";
import { readJobJson, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { cleanHooks, getClipText } from "./hookText.js";

const SYSTEM_PROMPT =
  "You write the short on-screen hook text that appears in the first seconds of TikTok, Reels and Shorts videos, so viewers keep watching.";

// The instructions come first and the clip's words last, which makes the AI faster.
const INSTRUCTIONS = `Write 3 different hook lines for a short vertical video. The hook is shown as big text over the first 3 seconds. Below is what the speaker says in the video.

Rules:
- 4 to 9 words each. Short enough to read in 3 seconds.
- Make the viewer curious about what comes next, without giving the whole answer away.
- Only use ideas that are really in the excerpt. Never invent facts, numbers or promises.
- Plain words. No emoji, no hashtags, no quotation marks, no all-caps.
- Make the 3 hooks different: for example a question, a bold statement, and a "most people get this wrong" style line.
- Put the strongest hook first.

Good hooks: "Most people quit in week two. Here is why." / "The one habit that changed my mornings" / "Why does fear keep winning?"
Bad hooks: "Watch this video" / "You won't believe what happens" / "An interesting talk about life"`;

const ANSWER_SCHEMA = {
  type: "object",
  properties: { hooks: { type: "array", items: { type: "string" }, minItems: 3, maxItems: 3 } },
  required: ["hooks"],
};

export function getHooksFileName(rank) {
  return `hook-${rank}.json`;
}

/*
  Hook Overlay, Step 2: the AI writes 3 hook lines for one clip.

  It reads only the words spoken inside the clip (from transcript.json), asks the AI for
  3 hooks, and saves them in hook-<rank>.json as { hooks: [...], chosen: 0 }.
  `chosen` is the hook that gets drawn on the video. It starts as the first (strongest) one,
  and the page can switch it to another.
*/
export async function writeHooks(jobId, rank) {
  const { clips } = await readJobJson(jobId, "clips.json");
  const clip = clips.find((candidate) => candidate.rank === rank);
  if (!clip) throw new Error(`This video has no clip number ${rank}.`);

  const { segments } = await readJobJson(jobId, "transcript.json");
  const clipText = getClipText(segments, clip.start, clip.end);

  const answer = await askOllama({
    system: SYSTEM_PROMPT,
    user: `${INSTRUCTIONS}\n\nExcerpt:\n${clipText}`,
    schema: ANSWER_SCHEMA,
    maxTokens: 200,
  });

  const hooks = cleanHooks(answer.hooks);
  if (hooks.length === 0) {
    throw new Error("The AI could not write a usable hook for this clip. Try again.");
  }

  const result = { hooks, chosen: 0 };
  await writeJobJson(jobId, getHooksFileName(rank), result);
  return result;
}
