import { spreadEvenly } from "./spreadEvenly.js";

// Rating a clip takes the AI about 11 seconds, and each start brings up to two clips.
// So the number of starts we rate is limited, to keep the wait reasonable:
// the longer the video, the more starts, up to a maximum.
const STARTS_PER_MINUTE = 1.5;
const MIN_STARTS = 3;
const MAX_STARTS = 10;

export function howManyStartsToRate(durationSeconds) {
  const wanted = Math.round((durationSeconds / 60) * STARTS_PER_MINUTE);
  return Math.min(MAX_STARTS, Math.max(MIN_STARTS, wanted));
}

/*
  Picks the starts whose clips get the full rating: the ones with the best openings.

  The highest scores go first. If a group of equal scores doesn't fit in the room that
  is left, an even spread of that group is taken, so the choice isn't bunched in one
  part of the video. The starts come back in time order.
*/
export function chooseBestStarts(openings, maxStarts) {
  const inTimeOrder = [...openings].sort((a, b) => a.start - b.start);
  const scoresBestFirst = [...new Set(inTimeOrder.map(({ score }) => score))].sort((a, b) => b - a);

  const chosen = [];
  for (const score of scoresBestFirst) {
    const room = maxStarts - chosen.length;
    if (room <= 0) break;
    const sameScore = inTimeOrder.filter((opening) => opening.score === score);
    chosen.push(...spreadEvenly(sameScore, room));
  }
  return chosen.sort((a, b) => a.start - b.start);
}
