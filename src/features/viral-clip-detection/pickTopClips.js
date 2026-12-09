import { readJobJson, writeJobJson } from "./jobStorage.js";

const MAX_CLIPS = 5;

/*
  Step 7: choose the clips to show the user.

  1. Put the rated clips in order, best score first.
  2. Go down that list and keep a clip only if it doesn't overlap a clip we already kept.
     (A clip that overlaps a better one is mostly the same moment again.)
  3. Stop at 5 clips. A short video may only have room for fewer.

  The result is saved as clips.json, the final answer of clip detection.
  It also holds the video's length, which the results page needs to draw the timeline.
*/
export async function pickTopClips(jobId) {
  const { ratings } = await readJobJson(jobId, "ratings.json");
  const { durationSeconds } = await readJobJson(jobId, "audio.json");

  const result = { durationSeconds, clips: chooseTopClips(ratings) };
  await writeJobJson(jobId, "clips.json", result);
  return result;
}

// Returns the best clips that don't overlap each other, best first, each with its rank (1, 2, 3...).
export function chooseTopClips(ratings, maxClips = MAX_CLIPS) {
  const bestFirst = [...ratings].sort(compareClips);

  const chosen = [];
  for (const clip of bestFirst) {
    if (chosen.length === maxClips) break;
    if (!chosen.some((kept) => overlaps(kept, clip))) chosen.push(clip);
  }
  return chosen.map((clip, index) => ({ rank: index + 1, ...clip }));
}

// Best score first. Scores often tie, so then the clip with the better opening goes first
// (the opening's score is the most reliable one), then the earlier clip, then the shorter one.
function compareClips(a, b) {
  return b.score - a.score || b.hook - a.hook || a.start - b.start || a.end - b.end;
}

// Two clips overlap when each one starts before the other ends.
// A clip that starts exactly where another ends does not overlap it.
function overlaps(a, b) {
  return a.start < b.end && b.start < a.end;
}
