import { getJobPlan, getPlan } from "../plans/planLimits.js";
import { readJobJson, readJobJsonIfExists, writeJobJson } from "./jobStorage.js";
import { writeClipTitle } from "./writeClipTitle.js";

// The most clips one video gives, on the free plan (see features/plans). A video's own plan is used when it is picked.
export const MAX_CLIPS = getPlan().maxShortsPerVideo;
// The lowest viral score (out of 100) a clip may have to be offered. Clips below it are left out.
// The thresholds are rules of thumb, not checked against real view counts.
export const MIN_CLIP_SCORE = 50;
// The AI is asked about at most this many starts for every place in the plan, however many it leaves out.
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
  4. The AI is shown each of those clips with every place it could end (15 to 60 seconds, see findCandidates.js) and
     picks the ending that makes the most complete sense, which need not be the longest or the best scored one. In the
     same answer it writes a title and a one-line reason, and says whether the clip makes sense on its own (see
     writeClipTitle.js). One that does not is left out, and the next best is tried. If every one is left out, the best
     clip is still offered.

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

  // `endings` are clips that begin at the same place, shortest first. Each one's text begins with the whole of the one
  // before it, so the AI gets the first clip's text and then what each later ending adds.
  const judge = (endings) => {
    const texts = endings.map((clip) => candidates.find(({ start, end }) => start === clip.start && end === clip.end).text);
    const parts = texts.map((text, index) => (index === 0 ? text : text.slice(texts[index - 1].length).trim()));
    return writeTitle(parts, textAfter(segments, endings.at(-1).end));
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

// Goes down the list like chooseTopClips, one start at a time. `judge(endings)` is given every good ending of that start
// and says which one to use; the start is kept only when it finds no problem.
async function chooseClipsThatMakeSense(ratings, maxClips, judge, onProgress) {
  const bestFirst = [...ratings].sort(compareClips);
  const expected = chooseTopClips(ratings, maxClips).length; // for the progress shown, if nothing is left out

  const chosen = [];
  const askedStarts = new Set(); // each start is asked about once, with all its endings
  let first = null; // the best clip the AI was asked about

  // Asks about one start. Gives back the clip with the ending the AI chose (`clip` itself when it chose none).
  const ask = async (clip, endings) => {
    const { title, reason, problem, ending } = await judge(endings);
    return { picked: { ...(endings[ending - 1] ?? clip), title, reason }, problem };
  };
  const endingsFrom = (start, clips) => clips.filter((other) => other.start === start).sort((a, b) => a.end - b.end);

  for (const clip of bestFirst) {
    if (chosen.length === maxClips || askedStarts.size === maxClips * CHECKS_PER_PLACE || clip.viralScore < MIN_CLIP_SCORE) break;
    if (askedStarts.has(clip.start) || chosen.some((kept) => overlaps(kept, clip))) continue;
    askedStarts.add(clip.start);

    // Only endings the AI could really have: good enough, and not running into a clip already kept.
    const free = bestFirst.filter((other) => other.viralScore >= MIN_CLIP_SCORE && !chosen.some((kept) => overlaps(kept, other)));
    const { picked, problem } = await ask(clip, endingsFrom(clip.start, free));
    first ??= picked;
    if (problem) {
      console.log(`Left out ${Math.round(picked.start)}s-${Math.round(picked.end)}s "${picked.title}": ${PROBLEMS[problem]}.`);
    } else {
      chosen.push(picked);
      await onProgress?.({ done: chosen.length, total: Math.max(expected, chosen.length) });
    }
  }

  // A video never ends up with no clip: the best one is offered even if it was left out or scores below the minimum.
  if (chosen.length === 0 && bestFirst.length > 0) {
    first ??= (await ask(bestFirst[0], endingsFrom(bestFirst[0].start, bestFirst))).picked;
    chosen.push(first);
    await onProgress?.({ done: 1, total: 1 });
  }
  // A chosen ending can score a little differently from the one that put its start in line, so the order is set again.
  return chosen.sort(compareClips).map((clip, index) => ({ rank: index + 1, ...clip }));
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
