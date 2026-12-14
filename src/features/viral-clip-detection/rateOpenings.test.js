// Automatic tests for the quick round (judging the openings). Run them with:  node --test
// Groq is replaced by a fake, so no AI and no internet are needed, but FFmpeg is (the clips' sound is measured).
// Which openings get judged, and when to stop, is tested in judgeOpenings.test.js.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { mock, test } from "node:test";
import { getJobFolder, jobFileExists, readJobJson, writeJobJson } from "./jobStorage.js";
import { listStarts, rateOpenings } from "./rateOpenings.js";
import { scoreOpeningsWithRules } from "./withoutAI.js";
import { chatAnswer, readPrompt, withFakeGroq } from "./withFakeGroq.js";
import { withTempJob } from "./withTempJob.js";

// Three starts, each in its own 30-second window (narrowStarts.js keeps one start per window).
const STARTS = [0, 30, 60];

// A video with one steady tone, and a transcript with one line per 10 seconds.
function makeAudio(jobId, seconds) {
  execFileSync("ffmpeg", [
    "-v", "error",
    "-f", "lavfi", "-i", `sine=frequency=300:sample_rate=16000:duration=${seconds}`,
    "-ac", "1", "-ar", "16000",
    path.join(getJobFolder(jobId), "audio.wav"),
  ]);
  return Promise.all([
    writeJobJson(jobId, "audio.json", { audioFileName: "audio.wav", durationSeconds: seconds }),
    writeJobJson(jobId, "transcript.json", {
      segments: Array.from({ length: seconds / 10 }, (_, index) => ({
        start: index * 10,
        end: index * 10 + 10,
        text: "Keep going every day and you will win in the end.",
      })),
    }),
  ]);
}

// A 90-second video. Three starts 30 seconds apart, the first one with two clips (25 s and 35 s), and the others with one (25 s).
async function prepareJob(jobId) {
  await makeAudio(jobId, 90);
  const candidates = STARTS.map((start) => ({ start, end: start + 25, opening: `Here is the opening at ${start}.`, text: `Text at ${start}.` }));
  candidates.splice(1, 0, { start: 0, end: 35, opening: "Here is the opening at 0.", text: "Longer text at 0." });
  await writeJobJson(jobId, "candidates.json", { candidates });
}

// A long video with `count` starts, 30 seconds apart, each with one 25 s clip. They do not overlap, so the quick
// round asks about them in questions of 10, and asks about all of them.
async function prepareLongJob(jobId, count) {
  await makeAudio(jobId, count * 30);
  const candidates = Array.from({ length: count }, (_, index) => ({
    start: index * 30,
    end: index * 30 + 25,
    opening: `Here is the opening at ${index * 30}.`,
    text: `Text at ${index * 30}.`,
  }));
  await writeJobJson(jobId, "candidates.json", { candidates });
}

// The opening lines in one question to the fake Groq (each is on a line like:  3. "Here is the opening at 30.").
const linesOf = (request) => [...readPrompt(request).matchAll(/^\d+\. (".*")$/gm)].map(([, quoted]) => JSON.parse(quoted));

// While `run` is going, a fake Groq gives each opening the hook from `hooks` (by opening line).
// Returns the questions it was asked: for each question, the opening lines in it.
async function withFakeAI(hooks, run) {
  const questions = [];
  await withFakeGroq((request) => {
    const lines = linesOf(request);
    questions.push(lines);
    return chatAnswer({ scores: lines.map((line) => hooks[line]) });
  }, run);
  return questions;
}

const limitReached = { status: 429, headers: { "retry-after": "1500" }, body: { error: { message: "Rate limit reached" } } };

// The sound of the AI being out of reach must not make the tests noisy.
function silenceWarnings() {
  return mock.method(console, "warn", () => {});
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

test("asks the AI about the openings in one question, and saves what it said in time order", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId);
    const progress = [];
    const hooks = { "Here is the opening at 0.": 9, "Here is the opening at 30.": 4, "Here is the opening at 60.": 8 };

    const questions = await withFakeAI(hooks, async () => {
      await rateOpenings(jobId, { onProgress: (state) => progress.push(state) });
    });

    // The clips overlap each other, so the top 5 never fills up and every opening is worth asking about.
    assert.equal(questions.length, 1);
    assert.deepEqual(questions[0].toSorted(), Object.keys(hooks).toSorted());
    assert.deepEqual(await readJobJson(jobId, "openings.json"), {
      openings: STARTS.map((start) => ({ start, opening: `Here is the opening at ${start}.`, score: hooks[`Here is the opening at ${start}.`] })),
    });
    assert.deepEqual(progress.map(({ done }) => done), [3]);
  });
});

test("a long video is asked about 10 openings at a time", async () => {
  await withTempJob(async (jobId) => {
    await prepareLongJob(jobId, 14);
    const hooks = Object.fromEntries(Array.from({ length: 14 }, (_, index) => [`Here is the opening at ${index * 30}.`, 7]));

    const questions = await withFakeAI(hooks, async () => {
      await rateOpenings(jobId);
    });

    assert.deepEqual(questions.map((lines) => lines.length), [10, 4]);
    const { openings } = await readJobJson(jobId, "openings.json");
    assert.equal(openings.length, 14);
    assert.ok(openings.every((opening) => opening.score === 7 && opening.by === undefined));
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

    // A line longer than the first sentence gets no score from the fake, and fails the run.
    const questions = await withFakeAI(hooks, async () => {
      await rateOpenings(jobId);
    });

    assert.deepEqual(questions.flat().toSorted(), firstSentences.toSorted());
    const { openings } = await readJobJson(jobId, "openings.json");
    assert.deepEqual(openings.map(({ opening }) => opening), firstSentences);
  });
});

test("an opening with quotes in it is told apart from the end of its line", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId);
    const { candidates } = await readJobJson(jobId, "candidates.json");
    const quoted = 'She said "stop" and walked away.';
    await writeJobJson(jobId, "candidates.json", { candidates: candidates.map((candidate) => ({ ...candidate, opening: quoted })) });

    const questions = await withFakeAI({ [quoted]: 6 }, async () => {
      await rateOpenings(jobId);
    });

    assert.deepEqual(questions[0], [quoted, quoted, quoted]); // the three starts all have this opening, and it arrives whole
  });
});

test("when the answer for the whole list is wrong twice, the openings are asked about one at a time", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId);
    const hooks = { "Here is the opening at 0.": 9, "Here is the opening at 30.": 4, "Here is the opening at 60.": 8 };
    const prompts = [];

    await withFakeGroq((request) => {
      prompts.push(readPrompt(request));
      const lines = linesOf(request);
      // A list of three gets only one score back, both times it is asked. A single opening is answered properly.
      return chatAnswer({ scores: lines.length > 1 ? [5] : [hooks[lines[0]]] });
    }, async () => {
      await rateOpenings(jobId);
    });

    assert.equal(prompts.length, 5); // the list, the list again, then the three openings one by one
    assert.match(prompts[1], /Your last answer could not be used\. The list has 1 scores, but there are 3 lines\./);
    assert.deepEqual(prompts.slice(2).map((prompt) => /^1\. (".*")$/m.exec(prompt)[1]).toSorted(), Object.keys(hooks).map((line) => JSON.stringify(line)).toSorted());
    const { openings } = await readJobJson(jobId, "openings.json");
    assert.deepEqual(openings.map(({ score }) => score), [9, 4, 8]);
  });
});

test("when even one opening gets no usable answer, the round stops with an error and saves nothing", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId);

    await withFakeGroq([chatAnswer({ scores: [11] })], async () => {
      await assert.rejects(rateOpenings(jobId), /answer could not be used/);
    });
    assert.equal(await jobFileExists(jobId, "openings.json"), false);
  });
});

test("when the AI cannot be used, the openings are scored by simple rules, and openings.json says so", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId);
    const warn = silenceWarnings();
    const progress = [];

    try {
      await withFakeGroq([limitReached], async () => {
        await rateOpenings(jobId, { onProgress: (state) => progress.push(state) });
      });
    } finally {
      warn.mock.restore();
    }

    const { openings } = await readJobJson(jobId, "openings.json");
    const lines = STARTS.map((start) => `Here is the opening at ${start}.`);
    assert.deepEqual(openings, STARTS.map((start, index) => ({ start, opening: lines[index], score: scoreOpeningsWithRules(lines)[index], by: "rules" })));
    assert.match(warn.mock.calls[0].arguments[0], /simple rules.*free limit has been reached/);
    assert.ok(progress.length > 0); // the screen still gets to see progress
  });
});

test("when the AI gives out halfway, every opening is scored by the rules, so that no scores are mixed", async () => {
  await withTempJob(async (jobId) => {
    await prepareLongJob(jobId, 14);
    const warn = silenceWarnings();
    let questionsAsked = 0;

    try {
      await withFakeGroq((request) => {
        questionsAsked++;
        // The first question (10 openings) is answered well. The second one finds the free limit used up.
        return questionsAsked === 1 ? chatAnswer({ scores: linesOf(request).map(() => 9) }) : limitReached;
      }, async () => {
        await rateOpenings(jobId);
      });
    } finally {
      warn.mock.restore();
    }

    const { openings } = await readJobJson(jobId, "openings.json");
    assert.equal(questionsAsked, 2);
    assert.equal(openings.length, 14);
    assert.ok(openings.every(({ by, score }) => by === "rules" && score !== 9)); // none of the AI's 9s were kept
  });
});

test("a wrong API key or a missing one is not hidden behind the rules: the round stops and says what to fix", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId);

    await withFakeGroq([{ status: 401, body: { error: { message: "Invalid API Key" } } }], async () => {
      await assert.rejects(rateOpenings(jobId), /did not accept the API key/);
    });
    await withFakeGroq([chatAnswer({ scores: [5, 5, 5] })], async () => {
      await assert.rejects(rateOpenings(jobId), /GROQ_API_KEY/);
    }, { apiKey: "" });
    assert.equal(await jobFileExists(jobId, "openings.json"), false);
  });
});
