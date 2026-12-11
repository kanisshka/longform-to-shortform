// Automatic tests for writing a clip's title. A fake stands in for Ollama, so no AI is needed.
// Run them with:  node --test
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { writeClipTitle } from "./writeClipTitle.js";

test("sends the excerpt last and gives back the trimmed title and reason", async () => {
  let question;
  const fakeFetch = mock.method(globalThis, "fetch", async (url, options) => {
    question = JSON.parse(options.body);
    return {
      ok: true,
      status: 200,
      json: async () => ({
        message: { content: JSON.stringify({ title: "  Why Most People Quit  ", reason: " The week two statistic. " }) },
        done_reason: "stop",
      }),
    };
  });

  try {
    const answer = await writeClipTitle("Most people quit in week two.");
    assert.deepEqual(answer, { title: "Why Most People Quit", reason: "The week two statistic." });
  } finally {
    fakeFetch.mock.restore();
  }

  // The fixed instructions come first and the changing excerpt last, so Ollama can reuse its cached start.
  const prompt = question.messages.at(-1).content;
  assert.ok(prompt.endsWith("Excerpt:\nMost people quit in week two."));
  assert.deepEqual(question.format.required, ["title", "reason"]);
  assert.equal(question.options.temperature, 0);
});

test("an answer that was cut off is an error, not half a title", async () => {
  const fakeFetch = mock.method(globalThis, "fetch", async () => ({
    ok: true,
    status: 200,
    json: async () => ({ message: { content: '{"title":"Why Most' }, done_reason: "length" }),
  }));

  try {
    await assert.rejects(writeClipTitle("Some text."), /cut off/);
  } finally {
    fakeFetch.mock.restore();
  }
});
