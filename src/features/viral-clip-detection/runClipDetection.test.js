// Automatic tests for running all the steps. Run them with:  node --test
// They use made-up steps, so no video, transcription or AI is needed.
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { readStatus, writeStatus } from "./jobStatus.js";
import { writeJobJson } from "./jobStorage.js";
import { beginClipDetection, runClipDetection } from "./runClipDetection.js";
import { withTempJob } from "./withTempJob.js";

// A made-up step: it notes that it ran (in `calls`) and saves its output file, like a real step.
// `beforeSaving` lets a test do something first, like failing or reporting progress.
function fakeStep(calls, name, stage, { beforeSaving, progressLabel } = {}) {
  return {
    stage,
    output: `${name}.json`,
    progressLabel,
    async run(jobId, options) {
      calls.push(name);
      await beforeSaving?.(jobId, options);
      await writeJobJson(jobId, `${name}.json`, {});
    },
  };
}

test("runs every step in order and ends as done", async () => {
  await withTempJob(async (jobId) => {
    const calls = [];
    const steps = [fakeStep(calls, "one", "extracting"), fakeStep(calls, "two", "rating")];

    await runClipDetection(jobId, steps);

    assert.deepEqual(calls, ["one", "two"]);
    assert.deepEqual(await readStatus(jobId), { state: "done" });
  });
});

test("skips a step whose output file already exists", async () => {
  await withTempJob(async (jobId) => {
    const calls = [];
    const steps = [fakeStep(calls, "one", "extracting"), fakeStep(calls, "two", "rating")];
    await writeJobJson(jobId, "one.json", {}); // an earlier run already did step one

    await runClipDetection(jobId, steps);

    assert.deepEqual(calls, ["two"]);
    assert.deepEqual(await readStatus(jobId), { state: "done" });
  });
});

test("a failing step stops the run and says which stage failed and why", async () => {
  await withTempJob(async (jobId) => {
    const calls = [];
    const failing = fakeStep(calls, "two", "transcribing", {
      beforeSaving() {
        throw new Error("No speech was found in this video.");
      },
    });
    const steps = [fakeStep(calls, "one", "extracting"), failing, fakeStep(calls, "three", "rating")];

    const consoleError = mock.method(console, "error", () => {}); // the failure is logged; keep the test output clean
    await runClipDetection(jobId, steps);
    consoleError.mock.restore();

    assert.deepEqual(calls, ["one", "two"]); // step three never ran
    assert.deepEqual(await readStatus(jobId), {
      state: "failed",
      stage: "transcribing",
      error: "We couldn't hear anyone speaking in this video. Try a video where someone is talking.",
    });
  });
});

test("after a failure, trying again continues with the step that failed", async () => {
  await withTempJob(async (jobId) => {
    const calls = [];
    let shouldFail = true;
    const flaky = fakeStep(calls, "two", "rating", {
      beforeSaving() {
        if (shouldFail) throw new Error("Could not reach Groq. Check the internet connection and try again.");
      },
    });
    const steps = [fakeStep(calls, "one", "extracting"), flaky];

    const consoleError = mock.method(console, "error", () => {});
    await runClipDetection(jobId, steps);
    consoleError.mock.restore();
    assert.equal((await readStatus(jobId)).state, "failed");

    shouldFail = false; // the connection to Groq is back
    await runClipDetection(jobId, steps);

    assert.deepEqual(calls, ["one", "two", "two"]); // step one was not repeated
    assert.deepEqual(await readStatus(jobId), { state: "done" });
  });
});

test("saves a step's progress while it runs", async () => {
  await withTempJob(async (jobId) => {
    let statusDuringStep;
    const rating = fakeStep([], "one", "rating", {
      progressLabel: "Rating the best clips",
      async beforeSaving(id, { onProgress }) {
        await onProgress({ done: 3, total: 16 });
        statusDuringStep = await readStatus(id);
      },
    });

    await runClipDetection(jobId, [rating]);

    assert.deepEqual(statusDuringStep, {
      state: "running",
      stage: "rating",
      detail: { label: "Rating the best clips", done: 3, total: 16 },
    });
  });
});

test("beginning marks the video as running, unless it already is", async () => {
  await withTempJob(async (jobId) => {
    assert.equal(await beginClipDetection(jobId), true);
    assert.deepEqual(await readStatus(jobId), { state: "running", stage: "extracting" });

    assert.equal(await beginClipDetection(jobId), false); // already running: don't start a second run
  });
});

test("a failed or finished video can be begun again", async () => {
  await withTempJob(async (jobId) => {
    await writeStatus(jobId, { state: "failed", stage: "rating", error: "Something went wrong." });
    assert.equal(await beginClipDetection(jobId), true);

    await writeStatus(jobId, { state: "done" });
    assert.equal(await beginClipDetection(jobId), true);
  });
});
