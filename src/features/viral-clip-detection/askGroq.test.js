// Automatic tests for asking the AI a question. A fake Groq server stands in for the real one,
// so these tests need no internet and no Groq account. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { askGroq, checkScore, UnusableAnswerError } from "./askGroq.js";
import { isGroqUnavailable } from "./groqRequest.js";
import { chatAnswer, readPrompt, readQuestion, withFakeGroq } from "./withFakeGroq.js";

const QUESTION = {
  system: "You judge things.",
  user: 'Judge this. Answer with JSON: {"score": a whole number from 1 to 10}',
  maxTokens: 120,
};

test("sends the question the way Groq expects, and returns the answer", async () => {
  await withFakeGroq([chatAnswer({ score: 7 })], async (requests) => {
    assert.deepEqual(await askGroq(QUESTION), { score: 7 });

    assert.equal(requests.length, 1);
    assert.equal(requests[0].path, "/openai/v1/chat/completions");
    assert.equal(requests[0].headers.authorization, "Bearer test-key");
    const sent = readQuestion(requests[0]);
    assert.equal(sent.model, "openai/gpt-oss-120b");
    assert.equal(sent.temperature, 0);
    assert.equal(sent.max_completion_tokens, 120);
    assert.deepEqual(sent.response_format, { type: "json_object" });
    assert.equal(sent.reasoning_effort, "low");
    assert.deepEqual(sent.messages, [
      { role: "system", content: "You judge things." },
      { role: "user", content: QUESTION.user },
    ]);
  });
});

test("another model can be chosen in the settings, and only models that think are given a thinking effort", async () => {
  await withFakeGroq([chatAnswer({ score: 7 })], async (requests) => {
    await askGroq(QUESTION);
    const sent = readQuestion(requests[0]);
    assert.equal(sent.model, "qwen/qwen3.8-27b");
    assert.equal("reasoning_effort" in sent, false);
  }, { env: { GROQ_AI_MODEL: "qwen/qwen3.8-27b" } });

  // A setting with nothing in it counts as no setting.
  await withFakeGroq([chatAnswer({ score: 7 })], async (requests) => {
    await askGroq(QUESTION);
    assert.equal(readQuestion(requests[0]).model, "openai/gpt-oss-120b");
  }, { env: { GROQ_AI_MODEL: "  " } });
});

test("an answer that was cut off is an error, and is not asked for again", async () => {
  await withFakeGroq([chatAnswer('{"title":"Why Most', "length")], async (requests) => {
    await assert.rejects(askGroq(QUESTION), (error) => error instanceof UnusableAnswerError && /cut off/.test(error.message));
    assert.equal(requests.length, 1);
  });
});

test("an answer that is not JSON is asked for once more, and the AI is told what was wrong", async () => {
  await withFakeGroq([chatAnswer("Sorry, I can't do that."), chatAnswer({ score: 6 })], async (requests) => {
    assert.deepEqual(await askGroq(QUESTION), { score: 6 });

    assert.equal(requests.length, 2);
    assert.equal(readPrompt(requests[0]), QUESTION.user);
    assert.equal(
      readPrompt(requests[1]),
      `${QUESTION.user}\n\nYour last answer could not be used. It was not valid JSON. Answer again, with only the JSON.`,
    );
  });
});

test("an answer the check refuses is asked for once more, with the check's own sentence, and the check's result is returned", async () => {
  const check = (answer) => {
    if (!Number.isInteger(answer.score)) throw new Error("The score was not a number.");
    return answer.score * 10;
  };
  await withFakeGroq([chatAnswer({ score: "high" }), chatAnswer({ score: 8 })], async (requests) => {
    assert.equal(await askGroq({ ...QUESTION, check }), 80);
    assert.match(readPrompt(requests[1]), /Your last answer could not be used\. The score was not a number\. Answer again/);
  });
});

test("gives up when the second answer cannot be used either, and keeps the reason", async () => {
  await withFakeGroq([chatAnswer("nope")], async (requests) => {
    await assert.rejects(askGroq(QUESTION), (error) => {
      assert.ok(error instanceof UnusableAnswerError);
      assert.equal(error.message, "The AI's answer could not be used.");
      assert.equal(error.cause.message, "It was not valid JSON.");
      return true;
    });
    assert.equal(requests.length, 2);
  });
});

test("a reply with no answer in it counts as an answer that cannot be used", async () => {
  await withFakeGroq([{ body: { choices: [] } }], async () => {
    await assert.rejects(askGroq(QUESTION), UnusableAnswerError);
  });
});

test("when Groq cannot be used for now, that is passed on as it is, so a fallback can step in", async () => {
  const limitReached = { status: 429, headers: { "retry-after": "1500" }, body: { error: { message: "limit" } } };
  await withFakeGroq([limitReached], async (requests) => {
    await assert.rejects(askGroq(QUESTION), (error) => isGroqUnavailable(error) && /free limit has been reached/.test(error.message));
    assert.equal(requests.length, 1);
  });
});

test("a missing API key is explained, and nothing is sent", async () => {
  await withFakeGroq([chatAnswer({ score: 7 })], async (requests) => {
    await assert.rejects(askGroq(QUESTION), (error) => /GROQ_API_KEY/.test(error.message) && !isGroqUnavailable(error));
    assert.equal(requests.length, 0);
  }, { apiKey: "" });
});

test("accepts whole numbers from 1 to 10 and refuses anything else", () => {
  assert.equal(checkScore(1), 1);
  assert.equal(checkScore(10), 10);
  for (const bad of [0, 11, 7.5, "7", null, undefined]) {
    assert.throws(() => checkScore(bad), { message: /whole number from 1 to 10/ });
  }
});
