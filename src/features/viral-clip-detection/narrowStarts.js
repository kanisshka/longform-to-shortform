import { bestScoreOf } from "./judgeOpenings.js";
import { SCORE_SCHEMA } from "./askOllama.js";

// Starts are grouped into windows this long (in seconds). Only one start per window is kept.
export const WINDOW_SECONDS = 30;

// An opening with fewer words than this ("Yeah.", "Okay so.") has nothing to hook anyone with.
export const MIN_OPENING_WORDS = 5;

// Openings that begin like this are a thank-you or a goodbye. The AI scores them 1 or 2 anyway.
const GOODBYE = /^["'(\[“‘]*(thank you|thanks|thank|bye|goodbye|see you|subscribe)\b/i;

/*
  Cuts the list of starts down before the AI is asked about any of them. The AI takes 1 to 3 seconds
  per question, so every start we leave out saves that time.

  1. Junk openings go: fewer than 5 words, or a thank-you or a goodbye. The AI would give these a
     1 or 2, so they would never reach the top 5. If that would leave nothing (a video with no real
     sentences), all starts are kept, so a video is never refused.
  2. One start per 30-second window. Starts a few seconds apart give clips that overlap, and the
     top 5 may not overlap, so at most one of them can ever be chosen. In each window we keep the
     start whose best clip has the best measured score (what it would get with a perfect hook).
     A tie goes to the earlier start.

  `starts` are { start, opening, clips: [{ start, end, signalScores }] }, see listStarts in
  rateOpenings.js. Gives back the kept starts in time order.
  This is a shortcut, not an exact rule: a good start can lose to a neighbour in its window that
  has better measured signals but a worse hook.
*/
export function narrowStarts(starts) {
  const real = starts.filter(({ opening }) => !isJunk(opening));
  const candidates = real.length > 0 ? real : starts;

  const bestInWindow = new Map();
  for (const item of candidates) {
    const window = Math.floor(item.start / WINDOW_SECONDS);
    const ceiling = bestScoreOf(item.clips, SCORE_SCHEMA.maximum);
    const best = bestInWindow.get(window);
    if (!best || ceiling > best.ceiling || (ceiling === best.ceiling && item.start < best.item.start)) {
      bestInWindow.set(window, { item, ceiling });
    }
  }
  return [...bestInWindow.values()].map(({ item }) => item).sort((a, b) => a.start - b.start);
}

function isJunk(opening) {
  return opening.trim().split(/\s+/).length < MIN_OPENING_WORDS || GOODBYE.test(opening.trim());
}
