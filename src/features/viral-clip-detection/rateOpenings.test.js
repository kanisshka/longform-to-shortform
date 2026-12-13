// Automatic tests for the quick round (judging the openings). Run them with:  node --test
// Ollama is replaced by a fake, so no AI is needed, but FFmpeg is (the clips' sound is measured).
// Which openings get judged, and when to stop, is tested in judgeOpenings.test.js.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { mock, test } from "node:test";
import { getJobFolder, jobFileExists, readJobJson, writeJobJson } from "./jobStorage.js";
import { listStarts, rateOpenings } from "./rateOpenings.js";
import { withTempJob } from "./withTempJob.js";

// Three starts, each in its own 30-second window (narrowStarts.js keeps one start per window).
const STARTS = [0, 30, 60];

// A 90-second video with one steady tone, and a transcript with one line per 10 seconds. Three starts
// 30 seconds apart, the first one with two clips (25 s and 35 s), and the others with one (25 s).
async function prepareJob(jobId) {
  execFileSync("ffmpeg", [
    "-v", "error",
    "-f", "lavfi", "-i", "sine=frequency=300:sample_rate=16000:duration=90",
    "-ac", "1", "-ar", "16000",
    path.join(getJobFolder(jobId), "audio.wav"),
  ]);
  await writeJobJson(jobId, "audio.json", { audioFileName: "audio.wav", durationSeconds: 90 });
  await writeJobJson(jobId, "transcript.json", {
    segments: Array.from({ length: 9 }, (_, index) => ({
      start: index * 10,
      end: index * 10 + 10,
      text: "Keep going every day and you will win in the end.",
    })),
  });
  const candidates = STARTS.map((start) => ({ start, end: start + 25, opening: `Here is the opening at ${start}.`, text: `Text at ${start}.` }));
  candidates.splice(1, 0, { start: 0, end: 35, opening: "Here is the opening at 0.", text: "Longer text at 0." });
  await writeJobJson(jobId, "candidates.json", { candidates });
}

// While `run` is going, a fake Ollama gives each opening the hook from `hooks` (by opening line).
// Returns the questions it was asked.
async function withFakeOllama(hooks, run) {
  const questions = [];
  const fakeFetch = mock.method(globalThis, "fetch", async (url, options) => {
    const prompt = JSON.parse(options.body).messages.at(-1).content;
    const opening = /Opening line: "(.*)"\n/.exec(prompt)[1];
    questions.push(opening);
    return {
      ok: true,
      status: 200,
      json: async () => ({ message: { content: JSON.stringify({ score: hooks[opening] }) }, done_reason: "stop" }),
    };
  });
  try {
    await run();
  } finally {
    fakeFetch.mock.restore();
  }
  return questions;
}

test("lists each start once, in time order, with its opening and its clips' measured scores", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId);
    const { candidates } = await readJobJson(jobId, "candidates.json");
    const starts = await listStarts(jobId, candidates);

    assert.deepEqual(starts.map(({ start }) => start), STARTS);
    assert.equal(starts[0].opening, "Here is the opening at 0.");
    assert.deepEqual(starts[0].clips.map(({ start, end }) => [start, end]), [[0, 25], [0, 35]]); // both clips of the start
    assert.equal(starts[1].clips.length, 1);
    for (const { clips } of starts) {
      for (const { signalScores } of clips) {
        assert.equal(signalScores.length, 5); // length, pace, energy, dead air, curiosity
        assert.ok(signalScores.every((score) => Number.isInteger(score) && score >= 0 && score <= 100));
      }
    }
  });
});

test("asks the AI about the openings, and saves what it said in time order", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId);
    const progress = [];
    const hooks = { "Here is the opening at 0.": 9, "Here is the opening at 30.": 4, "Here is the opening at 60.": 8 };

    const questions = await withFakeOllama(hooks, async () => {
      await rateOpenings(jobId, { onProgress: (state) => progress.push(state) });
    });

    // The clips overlap each other, so the top 5 never fills up and every opening is worth asking about.
    assert.equal(questions.length, 3);
    assert.deepEqual(await readJobJson(jobId, "openings.json"), {
      openings: STARTS.map((start) => ({ start, opening: `Here is the opening at ${start}.`, score: hooks[`Here is the opening at ${start}.`] })),
    });
    assert.deepEqual(progress.map(({ done }) => done), [1, 2, 3]);
  });
});

test("the AI is given only the first sentence of an opening, and openings.json shows what it read", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId);
    const { candidates } = await readJobJson(jobId, "candidates.json");
    await writeJobJson(jobId, "candidates.json", {
      candidates: candidates.map((candidate) => ({
        ...candidate,
        opening: `Here is question at ${candidate.start}? It goes on for a while. And then some more.`,
      })),
    });
    const firstSentences = STARTS.map((start) => `Here is question at ${start}?`);
    const hooks = Object.fromEntries(firstSentences.map((sentence) => [sentence, 7]));

    // A question about anything longer than the first sentence gets no score from the fake, and fails the run.
    const questions = await withFakeOllama(hooks, async () => {
      await rateOpenings(jobId);
    });

    assert.deepEqual(questions.toSorted(), firstSentences.toSorted());
    const { openings } = await readJobJson(jobId, "openings.json");
    assert.deepEqual(openings.map(({ opening }) => opening), firstSentences);
  });
});

test("when the AI cannot be reached, nothing is saved", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId);
    const fakeFetch = mock.method(globalThis, "fetch", async () => {
      throw new TypeError("fetch failed");
    });

    try {
      await assert.rejects(rateOpenings(jobId), /Could not reach Ollama/);
    } finally {
      fakeFetch.mock.restore();
    }
    assert.equal(await jobFileExists(jobId, "openings.json"), false);
  });
});
