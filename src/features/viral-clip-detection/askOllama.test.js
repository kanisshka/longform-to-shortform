// Automatic tests for talking to Ollama. A small fake Ollama server stands in for the real one,
// so these tests need neither Ollama nor the AI model. Run them with:  node --test
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";
import { askOllama, checkScore } from "./askOllama.js";

const QUESTION = {
  system: "You judge things.",
  user: "Judge this.",
  schema: { type: "object", properties: { score: { type: "integer" } }, required: ["score"] },
  maxTokens: 30,
};

// While `run` is going, a fake Ollama answers every question with `reply`.
// Returns the question the fake Ollama received.
async function withFakeOllama(reply, run) {
  let received;
  const server = createServer((request, response) => {
    let body = "";
    request.on("data", (chunk) => (body += chunk));
    request.on("end", () => {
      received = JSON.parse(body);
      response.writeHead(reply.status ?? 200, { "Content-Type": "application/json" });
      response.end(JSON.stringify(reply.body));
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  await withOllamaAt(`127.0.0.1:${server.address().port}`, run);
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  return received;
}

// Points the code at the given address for as long as `run` is going.
async function withOllamaAt(address, run) {
  const savedAddress = process.env.OLLAMA_HOST;
  process.env.OLLAMA_HOST = address;
  try {
    await run();
  } finally {
    if (savedAddress === undefined) delete process.env.OLLAMA_HOST;
    else process.env.OLLAMA_HOST = savedAddress;
  }
}

test("sends the question the way Ollama expects, and returns the answer", async () => {
  let answer;
  const received = await withFakeOllama(
    { body: { message: { content: '{"score":7}' }, done_reason: "stop" } },
    async () => {
      answer = await askOllama(QUESTION);
    },
  );

  assert.deepEqual(answer, { score: 7 });
  assert.equal(received.model, "llama3.2:3b");
  assert.equal(received.stream, false);
  assert.deepEqual(received.format, QUESTION.schema);
  assert.equal(received.options.temperature, 0);
  assert.equal(received.options.num_predict, 30);
  assert.deepEqual(received.messages, [
    { role: "system", content: "You judge things." },
    { role: "user", content: "Judge this." },
  ]);
});

test("says how to install the model when Ollama doesn't have it", async () => {
  await withFakeOllama({ status: 404, body: { error: "model 'llama3.2:3b' not found" } }, async () => {
    await assert.rejects(askOllama(QUESTION), { message: /ollama pull llama3\.2:3b/ });
  });
});

test("says so when Ollama fails in another way, and keeps Ollama's own message", async () => {
  await withFakeOllama({ status: 500, body: { error: "out of memory" } }, async () => {
    await assert.rejects(askOllama(QUESTION), (error) => {
      assert.equal(error.message, "Ollama could not answer the question.");
      assert.equal(error.cause.message, "out of memory");
      return true;
    });
  });
});

test("reports an answer that was cut off", async () => {
  await withFakeOllama({ body: { message: { content: '{"reason":"The sta' }, done_reason: "length" } }, async () => {
    await assert.rejects(askOllama(QUESTION), { message: /cut off/ });
  });
});

test("reports an answer that is not valid JSON", async () => {
  await withFakeOllama({ body: { message: { content: "Sorry, I can't do that." }, done_reason: "stop" } }, async () => {
    await assert.rejects(askOllama(QUESTION), { message: /could not be read/ });
  });
});

test("says so when Ollama can't be reached", async () => {
  // Start a server only to get a free port, then close it, so nothing is listening there.
  const server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const freePort = server.address().port;
  await new Promise((resolve) => server.close(resolve));

  await withOllamaAt(`127.0.0.1:${freePort}`, async () => {
    await assert.rejects(askOllama(QUESTION), { message: /Could not reach Ollama/ });
  });
});

test("accepts whole numbers from 1 to 10 and refuses anything else", () => {
  assert.equal(checkScore(1), 1);
  assert.equal(checkScore(10), 10);
  for (const bad of [0, 11, 7.5, "7", null, undefined]) {
    assert.throws(() => checkScore(bad), { message: /whole number from 1 to 10/ });
  }
});
