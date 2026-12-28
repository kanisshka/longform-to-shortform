// Automatic tests for writing a clip's title. A fake Groq stands in for the AI, so no AI and no internet are needed.
// Run them with:  node --test
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { chatAnswer, readPrompt, readQuestion, withFakeGroq } from "./withFakeGroq.js";
import { writeClipTitle } from "./writeClipTitle.js";

const limitReached = { status: 429, headers: { "retry-after": "1500" }, body: { error: { message: "Rate limit reached" } } };

test("sends the excerpt and gives back the trimmed title and reason", async () => {
  const reply = chatAnswer({ title: "  Why Most People Quit  ", reason: " The week two statistic. " });
  await withFakeGroq([reply], async (requests) => {
    const answer = await writeClipTitle(["Most people quit in week two."]);
    assert.deepEqual(answer, { title: "Why Most People Quit", reason: "The week two statistic." });

    // The instructions come first, then the excerpt, then the reminder of the shape of the answer.
    const prompt = readPrompt(requests[0]);
    assert.ok(prompt.includes("Excerpt:\nMost people quit in week two. [1]\n\nAnswer with JSON: {"));
    assert.equal(readQuestion(requests[0]).temperature, 0);
  });
});

test("says why a clip should be left out, and shows the AI what comes after the clip", async () => {
  const verdicts = [
    [{ clearStart: true, completeEnding: false, promo: false }, "end"],
    [{ clearStart: false, completeEnding: true, promo: false }, "start"],
    [{ clearStart: false, completeEnding: false, promo: true }, "promo"],
    [{ clearStart: "false" }, "start"],
    [{ clearStart: true, completeEnding: true, promo: false }, undefined],
  ];
  for (const [verdict, problem] of verdicts) {
    await withFakeGroq([chatAnswer({ title: "T", reason: "R.", ...verdict })], async (requests) => {
      assert.equal((await writeClipTitle(["Some text."], "And then this.")).problem, problem);
      assert.ok(readPrompt(requests[0]).includes("Excerpt:\nSome text. [1]\n\nWhat comes next in the video (not part of the short):\nAnd then this.\n\n"));
    });
  }
});

test("marks every place the clip can end, and gives back the one the AI chose", async () => {
  await withFakeGroq([chatAnswer({ ending: 2, title: "T", reason: "R." })], async (requests) => {
    const answer = await writeClipTitle(["Why do people quit?", "They expect results at once.", "Anyway, next topic."]);
    assert.deepEqual(answer, { title: "T", reason: "R.", ending: 2 });
    assert.ok(readPrompt(requests[0]).includes("Excerpt:\nWhy do people quit? [1] They expect results at once. [2] Anyway, next topic. [3]"));
  });
});

test("an answer without a title or a reason is asked for again, and then refused", async () => {
  await withFakeGroq([chatAnswer({ title: "", reason: "A reason." })], async (requests) => {
    await assert.rejects(writeClipTitle(["Some text."]), /answer could not be used/);
    assert.equal(requests.length, 2);
    assert.match(readPrompt(requests[1]), /The answer needs a "title" and a "reason"/);
  });
});

test("an answer that was cut off is an error, not half a title (and not hidden by the fallback)", async () => {
  await withFakeGroq([chatAnswer('{"title":"Why Most', "length")], async () => {
    await assert.rejects(writeClipTitle(["Some text."]), /cut off/);
  });
});

test("when the AI cannot be used, the title is the first words of the clip and the description says why", async () => {
  const warn = mock.method(console, "warn", () => {}); // it is logged; keep the test output clean
  try {
    await withFakeGroq([limitReached], async () => {
      const { title, reason } = await writeClipTitle(["Most people quit in week two.", "And here is why they do."]);
      assert.equal(title, "Most people quit in week two");
      assert.match(reason, /AI was not available/);
    });
  } finally {
    warn.mock.restore();
  }
  assert.match(warn.mock.calls[0].arguments[0], /title is taken from the clip's first words.*free limit has been reached/);
});

test("a wrong API key is not hidden behind the fallback", async () => {
  await withFakeGroq([{ status: 401, body: { error: { message: "Invalid API Key" } } }], async () => {
    await assert.rejects(writeClipTitle(["Some text."]), /did not accept the API key/);
  });
});
