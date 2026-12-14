// Automatic tests for writing the hooks of a clip. A fake Groq stands in for the AI, so no AI and no internet
// are needed. Run them with:  node --test
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { readJobJson, readJobJsonIfExists, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { chatAnswer, readPrompt, withFakeGroq } from "../viral-clip-detection/withFakeGroq.js";
import { withTempJob } from "../viral-clip-detection/withTempJob.js";
import { writeHooks } from "./writeHooks.js";

const limitReached = { status: 429, headers: { "retry-after": "1500" }, body: { error: { message: "Rate limit reached" } } };

// A video whose clip 1 runs from 10 s to 40 s. What is said before and after it must not reach the AI.
async function prepareJob(jobId, clipSegments) {
  await writeJobJson(jobId, "clips.json", { durationSeconds: 90, clips: [{ rank: 1, start: 10, end: 40, hook: 8, title: "T", reason: "R" }] });
  await writeJobJson(jobId, "transcript.json", {
    segments: [
      { start: 0, end: 10, text: "Before the clip." },
      ...clipSegments,
      { start: 40, end: 50, text: "After the clip." },
    ],
  });
}

const SENTENCES = [
  { start: 10, end: 25, text: "Why do you keep quitting in week two?" },
  { start: 25, end: 40, text: "The fix takes only five minutes a day." },
];

// Keeps the test output clean: the fallback logs why it was used.
function silenceWarnings() {
  return mock.method(console, "warn", () => {});
}

test("gives the AI only the words spoken inside the clip, and saves its hooks with the first one chosen", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId, SENTENCES);
    const hooks = ['"Why you quit in week two" \u{1F525}', "The five minute fix", "Most people get this wrong"];

    await withFakeGroq([chatAnswer({ hooks })], async (requests) => {
      const result = await writeHooks(jobId, 1);

      // Emoji and the quotes around a whole hook are removed (see cleanHooks).
      assert.deepEqual(result, { hooks: ["Why you quit in week two", "The five minute fix", "Most people get this wrong"], chosen: 0 });
      assert.deepEqual(await readJobJson(jobId, "hook-1.json"), result);

      const prompt = readPrompt(requests[0]);
      assert.ok(prompt.includes("Excerpt:\nWhy do you keep quitting in week two? The fix takes only five minutes a day.\n\nAnswer with JSON:"));
      assert.ok(!prompt.includes("Before the clip") && !prompt.includes("After the clip"));
    });
  });
});

test("a clip number the video does not have is an error", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId, SENTENCES);
    await assert.rejects(writeHooks(jobId, 7), /no clip number 7/);
  });
});

test("hooks that are all unusable are an error, not an empty file (and not hidden by the fallback)", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId, SENTENCES);
    await withFakeGroq([chatAnswer({ hooks: ["", "ok"] })], async () => {
      await assert.rejects(writeHooks(jobId, 1), /could not write a usable hook/);
    });
    assert.equal(await readJobJsonIfExists(jobId, "hook-1.json"), null);
  });
});

test("an answer with no list of hooks is asked for again, and then refused", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId, SENTENCES);
    await withFakeGroq([chatAnswer({ hooks: "just some text" })], async (requests) => {
      await assert.rejects(writeHooks(jobId, 1), /answer could not be used/);
      assert.equal(requests.length, 2);
      assert.match(readPrompt(requests[1]), /The answer needs a list called "hooks"/);
    });
  });
});

test("when the AI cannot be used, the hooks are sentences the speaker really says in the clip", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId, SENTENCES);
    const warn = silenceWarnings();
    try {
      await withFakeGroq([limitReached], async () => {
        assert.deepEqual(await writeHooks(jobId, 1), {
          hooks: ["Why do you keep quitting in week two?", "The fix takes only five minutes a day"],
          chosen: 0,
        });
      });
    } finally {
      warn.mock.restore();
    }
    assert.deepEqual((await readJobJson(jobId, "hook-1.json")).hooks.length, 2);
    assert.match(warn.mock.calls[0].arguments[0], /hooks are sentences from the clip.*free limit has been reached/);
  });
});

test("when the AI cannot be used and no sentence of the clip fits, the error says why the AI could not be used", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId, [{ start: 10, end: 40, text: "Yes." }]);
    const warn = silenceWarnings();
    try {
      await withFakeGroq([limitReached], async () => {
        await assert.rejects(writeHooks(jobId, 1), /free limit has been reached/);
      });
    } finally {
      warn.mock.restore();
    }
    assert.equal(await readJobJsonIfExists(jobId, "hook-1.json"), null);
  });
});

test("a wrong API key is not hidden behind the fallback", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId, SENTENCES);
    await withFakeGroq([{ status: 401, body: { error: { message: "Invalid API Key" } } }], async () => {
      await assert.rejects(writeHooks(jobId, 1), /did not accept the API key/);
    });
  });
});
