import assert from "node:assert/strict";
import { test } from "node:test";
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
