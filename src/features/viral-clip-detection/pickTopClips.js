import { readJobJson, writeJobJson } from "./jobStorage.js";
import { writeClipTitle } from "./writeClipTitle.js";

// No limit on the number of clips: every clip that is good enough is offered. (How many openings the AI judges is still
// limited, see MAX_OPENINGS in rateOpenings.js, so the wait has an end.)
export const MAX_CLIPS = Infinity;
// The lowest viral score a clip may have to be offered: 50. That is the upper part of "Fair" (45 to 59) and everything above it
// (see viral-score/combine.js getScoreLabel). Clips below 50 (the red zone) are left out.
// The thresholds are rules of thumb, not checked against real view counts.
export const MIN_CLIP_SCORE = 50;

/*
  Step 7: choose the clips to show the user, and give each a title.

  1. Put the scored clips in order, best viral score first.
  2. Go down that list and keep a clip only if it doesn't overlap a clip we already kept.
     (A clip that overlaps a better one is mostly the same moment again.)
  3. Keep every clip that is good enough (a viral score of MIN_CLIP_SCORE (50) or more). There is no limit on how many:
     a video with two good moments gets two clips, one with twenty gets twenty. If nothing reaches the minimum, the single
     best clip is still offered, so a video never ends up with no clip at all.
  4. The AI writes a title and a one-line reason for each of those clips, and only for those.

  The result is saved as clips.json, the final answer of clip detection.
  It also holds the video's length, which the results page needs to draw the timeline.

  onProgress({ done, total }) is called after each title. `writeTitle` is the AI's part,
  and can be swapped for a made-up one in tests.
*/
export async function pickTopClips(jobId, { onProgress, writeTitle = writeClipTitle } = {}) {
  const { ratings } = await readJobJson(jobId, "ratings.json");
  const { candidates } = await readJobJson(jobId, "candidates.json");
  const { durationSeconds } = await readJobJson(jobId, "audio.json");

  const topClips = chooseTopClips(ratings);
  const clips = [];
  for (const clip of topClips) {
    // A start has at most two clips and they end at different times, so start and end find exactly one.
    const { text } = candidates.find(({ start, end }) => start === clip.start && end === clip.end);
    const { title, reason } = await writeTitle(text);
    clips.push({ ...clip, title, reason });
    await onProgress?.({ done: clips.length, total: topClips.length });
  }

  const result = { durationSeconds, clips };
  await writeJobJson(jobId, "clips.json", result);
  return result;
}

// Returns the good clips that don't overlap each other, best first, each with its rank (1, 2, 3...): at most `maxClips` (no limit by default),
// none below `minScore` (except the single best clip when none reaches it).
export function chooseTopClips(ratings, maxClips = MAX_CLIPS, minScore = MIN_CLIP_SCORE) {
  const bestFirst = [...ratings].sort(compareClips);

  const chosen = [];
  for (const clip of bestFirst) {
    if (chosen.length === maxClips) break;
    if (chosen.length > 0 && clip.viralScore < minScore) break; // best first: every clip after this one is worse
    if (!chosen.some((kept) => overlaps(kept, clip))) chosen.push(clip);
  }
  return chosen.map((clip, index) => ({ rank: index + 1, ...clip }));
}

// Best viral score first. Scores often tie, so then the clip with the better opening goes first
// (the opening's score is what the AI is best at), then the earlier clip, then the shorter one.
function compareClips(a, b) {
  return b.viralScore - a.viralScore || b.hook - a.hook || a.start - b.start || a.end - b.end;
}

// Two clips overlap when each one starts before the other ends.
// A clip that starts exactly where another ends does not overlap it.
function overlaps(a, b) {
  return a.start < b.end && b.start < a.end;
}
