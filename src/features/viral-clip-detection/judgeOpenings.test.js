// Automatic tests for deciding which openings the AI is asked about. Run them with:  node --test
// The AI is replaced by a made-up judge, so no AI is needed.
import assert from "node:assert/strict";
import { test } from "node:test";
import { combineViralScore } from "../viral-score/combine.js";
import { judgeMostPromisingFirst } from "./judgeOpenings.js";
import { chooseTopClips } from "./pickTopClips.js";

// A start 100 s after the previous one, with one 30 s clip whose five measured scores are all `measured`.
// So the clip's score is half its hook's score and half `measured`: a perfect hook gives 50 + measured / 2.
function start(index, measured) {
  const from = index * 100;
  return { start: from, opening: `Opening ${index}`, clips: [{ start: from, end: from + 30, signalScores: Array(5).fill(measured) }] };
}

// A judge that gives each start the hook from `hooks` (by start time), and remembers who it was asked about
// (`asked`) and how the questions were grouped (`batches`, the start times of each question).
function judgeWith(hooks) {
  const asked = [];
  const batches = [];
  const judge = async (batch) => {
    batches.push(batch.map(({ start: from }) => from));
    return batch.map(({ start: from }) => {
      asked.push(from);
      return hooks[from] ?? hooks.default;
    });
  };
  return { judge, asked, batches };
}

// These tests are about how the stop rule works, with room for five clips and no minimum score.
const TOP_FIVE = { maxClips: 5, minScore: 0 };
const NO_LIMIT = 1000;

test("asks about the most promising starts first (the best measured clips)", async () => {
  const starts = [start(0, 60), start(1, 90), start(2, 75)];
  const { judge, asked } = judgeWith({ default: 9 });

  await judgeMostPromisingFirst(starts, { judge, maxJudged: NO_LIMIT, ...TOP_FIVE });

  assert.deepEqual(asked, [100, 200, 0]); // measured 90, then 75, then 60
});

test("stops when no start left could get into the top 5, even with a perfect hook", async () => {
  // Five starts that can reach 100, and five that cannot get above 70.
  const starts = [...[0, 1, 2, 3, 4].map((i) => start(i, 100)), ...[5, 6, 7, 8, 9].map((i) => start(i, 40))];
  const { judge, asked } = judgeWith({ default: 10 });

  const openings = await judgeMostPromisingFirst(starts, { judge, maxJudged: NO_LIMIT, ...TOP_FIVE });

  assert.deepEqual(asked, [0, 100, 200, 300, 400]); // the other five were never asked about
  assert.deepEqual(openings.map(({ start: from }) => from), [0, 100, 200, 300, 400]);
});

test("keeps asking while the 5th best score is still low enough to be beaten", async () => {
  // The five best-measured starts get a poor hook (score 56), so the starts measured at 80 (ceiling 90) can still win.
  // They get a good hook (score 85), and then the three measured at 20 (ceiling 60) cannot win any more.
  const starts = [
    ...[0, 1, 2, 3, 4].map((i) => start(i, 100)),
    ...[5, 6, 7, 8, 9].map((i) => start(i, 80)),
    ...[10, 11, 12].map((i) => start(i, 20)),
  ];
  const hooks = { default: 9, 0: 2, 100: 2, 200: 2, 300: 2, 400: 2 };
  const { judge, asked } = judgeWith(hooks);

  await judgeMostPromisingFirst(starts, { judge, maxJudged: NO_LIMIT, ...TOP_FIVE });

  assert.equal(asked.length, 10);
  assert.ok(![1000, 1100, 1200].some((from) => asked.includes(from)));
});

test("a tie is not enough to stop, because a perfect hook can win a tie", async () => {
  const starts = [0, 1, 2, 3, 4, 5].map((i) => start(i, 100));
  const { judge, asked } = judgeWith({ default: 10 }); // all six score exactly 100, and the sixth has the same ceiling

  await judgeMostPromisingFirst(starts, { judge, maxJudged: NO_LIMIT, ...TOP_FIVE });

  assert.equal(asked.length, 6);
});

test("never stops before there are 5 clips that don't overlap", async () => {
  // Eight clips of 30 s starting 5 s apart: at most 2 of them fit side by side, so the top 5 is never full.
  const starts = Array.from({ length: 8 }, (_, i) => ({
    start: i * 5,
    opening: `Opening ${i}`,
    clips: [{ start: i * 5, end: i * 5 + 30, signalScores: Array(5).fill(i === 0 ? 100 : 10) }],
  }));
  const { judge, asked } = judgeWith({ default: 9 });

  await judgeMostPromisingFirst(starts, { judge, maxJudged: NO_LIMIT, ...TOP_FIVE });

  assert.equal(asked.length, 8);
});

test("asks about at most the number it is given", async () => {
  const starts = Array.from({ length: 10 }, (_, i) => start(i, 70));
  const { judge, asked } = judgeWith({ default: 9 });

  const openings = await judgeMostPromisingFirst(starts, { judge, maxJudged: 4, ...TOP_FIVE });

  assert.equal(asked.length, 4);
  assert.equal(openings.length, 4);
});

test("gives the judged openings back in time order, with the score the judge gave", async () => {
  const starts = [start(0, 60), start(1, 90), start(2, 75)];
  const { judge } = judgeWith({ 0: 5, 100: 9, 200: 7 });

  const openings = await judgeMostPromisingFirst(starts, { judge, maxJudged: NO_LIMIT, ...TOP_FIVE });

  assert.deepEqual(openings, [
    { start: 0, opening: "Opening 0", score: 5 },
    { start: 100, opening: "Opening 1", score: 9 },
    { start: 200, opening: "Opening 2", score: 7 },
  ]);
});

test("reports progress after each answer, and the total never falls below what is done", async () => {
  const starts = [...[0, 1, 2, 3, 4].map((i) => start(i, 100)), ...[5, 6, 7, 8, 9].map((i) => start(i, 40))];
  const { judge } = judgeWith({ default: 10 });
  const progress = [];

  await judgeMostPromisingFirst(starts, { judge, maxJudged: NO_LIMIT, ...TOP_FIVE, onProgress: (state) => progress.push(state) });

  assert.deepEqual(progress.map(({ done }) => done), [1, 2, 3, 4, 5]);
  assert.ok(progress.every(({ done, total }) => total >= done));
  assert.deepEqual(progress.at(-1), { done: 5, total: 5 }); // nothing left that is worth asking about
  assert.ok(progress[0].total <= 10);
});

test("no starts means no openings", async () => {
  const { judge, asked } = judgeWith({ default: 9 });
  assert.deepEqual(await judgeMostPromisingFirst([], { judge, maxJudged: NO_LIMIT, ...TOP_FIVE }), []);
  assert.deepEqual(asked, []);
});

// ---------- asking about several openings at once ----------

test("asks about several starts in one go, the most promising first", async () => {
  const starts = [start(0, 60), start(1, 90), start(2, 75), start(3, 80)];
  const { judge, batches } = judgeWith({ default: 9 });

  await judgeMostPromisingFirst(starts, { judge, maxJudged: NO_LIMIT, ...TOP_FIVE, batchSize: 3 });

  assert.deepEqual(batches, [[100, 300, 200], [0]]); // measured 90, 80, 75, and then 60 on its own
});

test("once the top 5 is known, a batch is cut short at the first start that cannot matter any more", async () => {
  // Five starts measured at 100 get a hook of 5 each (score 72): that is the 5th best score after the first batch.
  // Of the starts left, the three measured at 80 can still win (ceiling 90) but the three at 20 cannot (ceiling 60).
  const starts = [
    ...[0, 1, 2, 3, 4].map((i) => start(i, 100)),
    ...[5, 6, 7].map((i) => start(i, 80)),
    ...[8, 9, 10].map((i) => start(i, 20)),
  ];
  const { judge, batches } = judgeWith({ default: 9, 0: 5, 100: 5, 200: 5, 300: 5, 400: 5 });

  await judgeMostPromisingFirst(starts, { judge, maxJudged: NO_LIMIT, ...TOP_FIVE, batchSize: 5 });

  assert.deepEqual(batches, [[0, 100, 200, 300, 400], [500, 600, 700]]); // the second batch holds three, not five
});

test("a batch is built before its answers are known, so it can hold a few starts that turn out not to matter", async () => {
  // The cost of asking in batches: while the top 5 is not known yet, the batch is simply the next most promising starts.
  const starts = [...[0, 1, 2, 3, 4].map((i) => start(i, 100)), ...[5, 6, 7, 8, 9].map((i) => start(i, 40))];
  const { judge, asked } = judgeWith({ default: 10 });

  await judgeMostPromisingFirst(starts, { judge, maxJudged: NO_LIMIT, ...TOP_FIVE, batchSize: 4 });

  assert.equal(asked.length, 8); // one at a time it was 5. Two questions instead of five.
});

test("never asks about more than the number it is given, also in batches", async () => {
  const starts = Array.from({ length: 10 }, (_, i) => start(i, 70));
  const { judge, batches } = judgeWith({ default: 9 });

  const openings = await judgeMostPromisingFirst(starts, { judge, maxJudged: 6, ...TOP_FIVE, batchSize: 4 });

  assert.deepEqual(batches.map((batch) => batch.length), [4, 2]);
  assert.equal(openings.length, 6);
});

test("reports progress after each batch", async () => {
  const starts = [...[0, 1, 2, 3, 4].map((i) => start(i, 100)), ...[5, 6, 7, 8, 9].map((i) => start(i, 40))];
  const { judge } = judgeWith({ default: 10 });
  const progress = [];

  await judgeMostPromisingFirst(starts, { judge, maxJudged: NO_LIMIT, ...TOP_FIVE, batchSize: 3, onProgress: (state) => progress.push(state) });

  assert.deepEqual(progress.map(({ done }) => done), [3, 6]);
  assert.deepEqual(progress.at(-1), { done: 6, total: 6 });
});

test("a judge that gives back the wrong number of scores is an error, not silent wrong scores", async () => {
  const starts = [start(0, 60), start(1, 90)];
  await assert.rejects(
    judgeMostPromisingFirst(starts, { judge: async () => [9], maxJudged: NO_LIMIT, ...TOP_FIVE, batchSize: 2 }),
    /gave 1 scores for 2 openings/,
  );
});

// The important one. Skipping openings must never change the clips that are offered.
// Many made-up videos (a fixed seed, so a failure can be repeated): the top 5 found by asking about only
// the promising openings must be exactly the top 5 found by asking about every opening. It is checked one at a
// time and in batches of 3 and 10.
const LIMITS = [TOP_FIVE, {}, { maxClips: 3, minScore: 60 }, { maxClips: 10, minScore: 70 }]; // {} = the real defaults: no limit on clips, minimum 50

for (const [limitIndex, limits] of LIMITS.entries()) test(`the offered clips are the same as when every opening is judged (limits ${JSON.stringify(limits)})`, async () => {
  let seed = 12345 + limitIndex;
  const random = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const randomInt = (low, high) => low + Math.floor(random() * (high - low + 1));

  let timesItStoppedEarly = 0;
  for (let trial = 0; trial < 300; trial++) {
    const starts = Array.from({ length: randomInt(1, 60) }, (_, i) => {
      const from = randomInt(0, 1500);
      const clipCount = randomInt(1, 2);
      return {
        start: from,
        opening: `Opening ${trial}-${i}`,
        clips: Array.from({ length: clipCount }, () => ({
          start: from,
          end: from + randomInt(20, 60),
          signalScores: Array.from({ length: 5 }, () => randomInt(0, 100)),
        })),
      };
    });
    const hookOf = new Map(starts.map(({ opening }) => [opening, randomInt(1, 10)]));
    const scoredClipsOf = (judged) =>
      starts
        .filter(({ opening }) => judged.has(opening))
        .flatMap(({ clips, opening }) =>
          clips.map(({ start: from, end, signalScores }) => ({
            start: from,
            end,
            hook: hookOf.get(opening),
            viralScore: combineViralScore({ aiScore: hookOf.get(opening), signalScores }),
          })),
        );

    const judged = await judgeMostPromisingFirst(starts, {
      judge: async (batch) => batch.map(({ opening }) => hookOf.get(opening)),
      maxJudged: NO_LIMIT, ...limits,
      batchSize: [1, 3, 10][trial % 3],
    });
    if (judged.length < starts.length) timesItStoppedEarly++;

    const fromPromising = chooseTopClips(scoredClipsOf(new Set(judged.map(({ opening }) => opening))), limits.maxClips, limits.minScore);
    const fromEverything = chooseTopClips(scoredClipsOf(new Set(starts.map(({ opening }) => opening))), limits.maxClips, limits.minScore);
    assert.deepEqual(fromPromising, fromEverything, `trial ${trial} gave different clips`);
  }
  // The test only means something if the early stop really happened in many of the trials.
  // With the real defaults (no limit on clips, minimum 50) it cannot: the lowest ceiling a start can have is 50 (a perfect hook
  // on a clip measured 0), so no opening is ever safe to skip, and the AI is asked about all of them (up to maxJudged).
  const canStopEarly = limits.maxClips !== undefined || limits.minScore > 50;
  if (canStopEarly) assert.ok(timesItStoppedEarly > 15, `it only stopped early ${timesItStoppedEarly} times`);
  else assert.equal(timesItStoppedEarly, 0);
});
