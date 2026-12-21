import assert from "node:assert/strict";
import { access, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { getJobFolder, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { withTempJob } from "../viral-clip-detection/withTempJob.js";
import { applyTextEdits, isValidEdit, readEditableWords, saveEditedWords } from "./editWords.js";

const original = [
  { start: 0, end: 1, text: "helo" },
  { start: 1, end: 3, text: "wrld" },
  { start: 3, end: 4, text: "um" },
];

test("typed texts replace the words, a text with two words shares the time, an empty text removes the word", () => {
  const words = applyTextEdits(original, ["Hello", "New York", ""]);
  assert.deepEqual(words, [
    { start: 0, end: 1, text: "Hello" },
    { start: 1, end: 2, text: "New" },
    { start: 2, end: 3, text: "York" },
  ]);
});

test("an edit must have one text for each original word", () => {
  assert.equal(isValidEdit(original, ["a", "b", "c"]), true);
  assert.equal(isValidEdit(original, ["a", "b"]), false);
  assert.equal(isValidEdit(original, ["a", "b", 3]), false);
  assert.equal(isValidEdit(original, "nope"), false);
});

test("saving keeps the transcript, shows the edit, and deletes the old videos; going back removes the edit", async () => {
  await withTempJob(async (jobId) => {
    await writeJobJson(jobId, "transcript.json", { words: [{ start: 10, end: 11, text: "helo" }, { start: 11, end: 12, text: "wrld" }] });
    await writeJobJson(jobId, "clips.json", { clips: [{ rank: 1, start: 10, end: 12 }] });
    await writeFile(path.join(getJobFolder(jobId), "final-1.mp4"), "x");
    await saveEditedWords(jobId, 1, ["Hello", "world"]);
    const { edited, words } = await readEditableWords(jobId, 1);
    assert.equal(edited, true);
    assert.deepEqual(words.map((w) => [w.start, w.text, w.original]), [[0, "Hello", "helo"], [1, "world", "wrld"]]);
    await assert.rejects(access(path.join(getJobFolder(jobId), "final-1.mp4")));
    await assert.rejects(saveEditedWords(jobId, 1, ["only one"]));
    await saveEditedWords(jobId, 1, null);
    assert.equal((await readEditableWords(jobId, 1)).edited, false);
  });
});
