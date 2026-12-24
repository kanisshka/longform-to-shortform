import { scoreCuriosity } from "../viral-score/signals.js";
import { BEST_SCORE, WORST_SCORE } from "./askGroq.js";

/*
  What the app does when the AI cannot be used for now (Groq's free limit is used up, or there is no connection),
  so that a video can still be processed. It is plain code and needs no AI. The result is not as good as the AI's,
  so the page says so wherever it shows it.

  Only a problem of that kind leads here (see isGroqUnavailable in groqRequest.js). A wrong API key or a wrong
  request still stops the run with a message, so that nobody gets weaker results without knowing why.
  (The same fallback for the hook lines of the hook overlay is in features/hook-overlay/hooksWithoutAI.js.)
*/

// Scores opening lines by the simple cues the page already measures (see features/viral-score/signals.js):
// a question, a number, "you", a tension word. Those give 25 to 100 points, which this puts on the AI's scale.
// Takes a list of opening lines and gives back a list of scores, in the same order.
export function scoreOpeningsWithRules(openings) {
  return openings.map((opening) => {
    const { score } = scoreCuriosity(opening);
    return Math.round(WORST_SCORE + (score / 100) * (BEST_SCORE - WORST_SCORE));
  });
}

// Speech can go on for a long time without a full stop. Only such a run-on is cut.
const MAX_TITLE_WORDS = 30;

// What the page shows under the title, instead of the AI's description.
const REASON = "Picked by its measured score. The AI was not available to describe it.";

// A title from the clip's own words: its first sentence, whole (without its full stop). "…" shows when it had to be cut.
export function titleWithoutAI(text) {
  const end = /[.?!](\s|$)/.exec(text); // where the first sentence ends
  const sentence = end ? text.slice(0, end.index + 1) : text;
  const words = sentence
    .replace(/\.+$/, "")
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return { title: "Untitled clip", reason: REASON };

  const title = words.slice(0, MAX_TITLE_WORDS).join(" ");
  return { title: words.length > MAX_TITLE_WORDS ? `${title}…` : title, reason: REASON };
}
