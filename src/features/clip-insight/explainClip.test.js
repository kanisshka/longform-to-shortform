import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { chatAnswer, withFakeGroq } from "../viral-clip-detection/withFakeGroq.js";
import { withTempJob } from "../viral-clip-detection/withTempJob.js";
import { explainClip } from "./explainClip.js";
import { explainWithoutAI } from "./explainWithoutAI.js";

const clipText = "Why do people avoid failing on purpose? Because failure feels like a verdict. But failing on purpose teaches you more than winning by luck.";

test("the basic explanation uses the clip's own facts and flags a hook that does not match", () => {
  const good = explainWithoutAI({ score: 84, seconds: 30, hookText: "Why avoid failing on purpose?", reason: "A clear question with an answer.", clipText });
  assert.equal(good.hook.rating, "strong");
  assert.match(good.verdict, /strong pick/i);
  assert.ok(good.engaging.some((point) => point.includes("84")));
  assert.ok(good.engaging.some((point) => /opens with a question/i.test(point)));

  const off = explainWithoutAI({ score: 50, seconds: 80, hookText: "Money secrets nobody tells", reason: "", clipText });
  assert.equal(off.hook.rating, "ok");
  assert.ok(off.improve.some((point) => /another hook/i.test(point)));
  assert.ok(off.improve.some((point) => /over a minute/i.test(point)));
});

test("a clip that stops mid-sentence and has no hook is flagged", () => {
  const result = explainWithoutAI({ score: null, seconds: 20, hookText: "", reason: "", clipText: "So the thing is that we never really" });
  assert.equal(result.hook.rating, "weak");
  assert.equal(result.ending.rating, "weak");
  assert.ok(result.improve.length >= 2);
});

test("a basic explanation is not kept for good: opening it again asks the AI, and the AI's answer is kept", async () => {
  const limitReached = { status: 429, headers: { "retry-after": "1500" }, body: { error: { message: "Rate limit reached" } } };
  const part = { rating: "ok", text: "From the AI." };
  const fromAI = chatAnswer({ verdict: "Post it.", hook: part, middle: part, ending: part, engaging: ["A question."], improve: ["Nothing."] });
  const warn = mock.method(console, "warn", () => {}); // the fallback is logged; keep the test output clean

  try {
    await withTempJob(async (jobId) => {
      await writeJobJson(jobId, "clips.json", { clips: [{ rank: 1, start: 0, end: 10, title: "Failing on purpose", viralScore: 70 }] });
      await writeJobJson(jobId, "transcript.json", { segments: [{ start: 0, end: 10, text: clipText }] });

      await withFakeGroq([limitReached, fromAI], async (requests) => {
        assert.equal((await explainClip(jobId, 1)).source, "basic"); // the free limit is used up
        assert.equal((await explainClip(jobId, 1)).source, "ai"); // opened again: the AI is asked again
        assert.equal((await explainClip(jobId, 1)).source, "ai"); // from now on the saved answer is used
        assert.equal(requests.length, 2);
      });
    });
  } finally {
    warn.mock.restore();
  }
});
