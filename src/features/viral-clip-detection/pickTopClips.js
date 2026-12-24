import { getJobPlan, getPlan } from "../plans/planLimits.js";
import { readJobJson, readJobJsonIfExists, writeJobJson } from "./jobStorage.js";
import { writeClipTitle } from "./writeClipTitle.js";

// The most clips one video gives, on the free plan (see features/plans). A video's own plan is used when it is picked.
export const MAX_CLIPS = getPlan().maxShortsPerVideo;
// The lowest viral score (out of 100) a clip may have to be offered. Clips below it are left out.
// The thresholds are rules of thumb, not checked against real view counts.
export const MIN_CLIP_SCORE = 50;
// The AI is asked about at most this many clips for every place in the plan, however many it leaves out.
const CHECKS_PER_PLACE = 2;
// How much of what is said after a clip the AI sees, to tell whether the clip stops too early.
const WORDS_AFTER = 40;

const PROBLEMS = { promo: "an advert or an introduction", start: "its opening needs what was said before", end: "it stops before its point is made" };

/*
  Step 7: choose the clips to show the user, and give each a title.

  1. Put the scored clips in order, best viral score first.
  2. Go down that list and keep a clip only if it doesn't overlap a clip we already kept.
     (A clip that overlaps a better one is mostly the same moment again.)
  3. Keep the clips that are good enough (a viral score of MIN_CLIP_SCORE (50) or more), up to the most the video's plan
     allows (10 on the free plan): a video with two good moments gets two clips, one with twenty gets the best ten. If
     nothing reaches the minimum, the single best clip is still offered, so a video never ends up with no clip at all.
  4. The AI reads each of those clips in full to write its title and a one-line reason, and says whether it makes sense
     on its own (see writeClipTitle.js). One that does not is left out, and the next best is tried. If every one is
     left out, the best clip is still offered.

  The result is saved as clips.json, the final answer of clip detection.
  It also holds the video's length, which the results page needs to draw the timeline.

  onProgress({ done, total }) is called after each title. `writeTitle` is the AI's part,
  and can be swapped for a made-up one in tests.
*/
export async function pickTopClips(jobId, { onProgress, writeTitle = writeClipTitle } = {}) {
  const { ratings } = await readJobJson(jobId, "ratings.json");
  const { candidates } = await readJobJson(jobId, "candidates.json");
  const { durationSeconds } = await readJobJson(jobId, "audio.json");

  const { maxShortsPerVideo } = await getJobPlan(jobId);
  const { segments = [] } = (await readJobJsonIfExists(jobId, "transcript.json")) ?? {};

  const judge = (clip) => {
    // A start has at most two clips and they end at different times, so start and end find exactly one.
    const { text } = candidates.find(({ start, end }) => start === clip.start && end === clip.end);
    return writeTitle(text, textAfter(segments, clip.end));
  };
  const clips = await chooseClipsThatMakeSense(ratings, maxShortsPerVideo, judge, onProgress);

  const result = { durationSeconds, clips };
  await writeJobJson(jobId, "clips.json", result);
  return result;
}

// Returns the good clips that don't overlap each other, best first, each with its rank (1, 2, 3...): at most `maxClips` (the free plan's limit by default),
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

// Goes down the list like chooseTopClips, but keeps a clip only when `judge(clip)` finds no problem with it.
async function chooseClipsThatMakeSense(ratings, maxClips, judge, onProgress) {
  const bestFirst = [...ratings].sort(compareClips);
  const expected = chooseTopClips(ratings, maxClips).length; // for the progress shown, if nothing is left out

  const chosen = [];
  const badStarts = new Set(); // another clip with the same start (or end) would have the same problem, so it is not asked about
  const badEnds = new Set();
  let first = null; // the best clip the AI was asked about
  let asked = 0;

  for (const clip of bestFirst) {
    if (chosen.length === maxClips || asked === maxClips * CHECKS_PER_PLACE || clip.viralScore < MIN_CLIP_SCORE) break;
    if (badStarts.has(clip.start) || badEnds.has(clip.end) || chosen.some((kept) => overlaps(kept, clip))) continue;

    const { title, reason, problem } = await judge(clip);
    asked++;
    first ??= { ...clip, title, reason };
    if (problem) {
      if (problem === "end") badEnds.add(clip.end);
      else badStarts.add(clip.start);
      console.log(`Left out ${Math.round(clip.start)}s-${Math.round(clip.end)}s "${title}": ${PROBLEMS[problem]}.`);
    } else {
      chosen.push({ ...clip, title, reason });
      await onProgress?.({ done: chosen.length, total: Math.max(expected, chosen.length) });
    }
  }

  // A video never ends up with no clip: the best one is offered even if it was left out or scores below the minimum.
  if (chosen.length === 0 && bestFirst.length > 0) {
    if (!first) {
      const { title, reason } = await judge(bestFirst[0]);
      first = { ...bestFirst[0], title, reason };
    }
    chosen.push(first);
    await onProgress?.({ done: 1, total: 1 });
  }
  return chosen.map((clip, index) => ({ rank: index + 1, ...clip }));
}

// The first words said after `time`.
function textAfter(segments, time) {
  const later = segments.filter((segment) => segment.start >= time - 0.05).map((segment) => segment.text);
  return later.join(" ").split(/\s+/).filter(Boolean).slice(0, WORDS_AFTER).join(" ");
}

// Best viral score first. Scores often tie, so then the clip with the better opening goes first
// (the opening's score is what the AI is best at), then the longer clip, then the earlier one.
function compareClips(a, b) {
  return b.viralScore - a.viralScore || b.hook - a.hook || b.end - b.start - (a.end - a.start) || a.start - b.start;
}

// Two clips overlap when each one starts before the other ends.
// A clip that starts exactly where another ends does not overlap it.
function overlaps(a, b) {
  return a.start < b.end && b.start < a.end;
}
