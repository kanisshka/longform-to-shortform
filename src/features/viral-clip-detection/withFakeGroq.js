// Only for the automatic tests: a small web server that stands in for Groq, so the tests need
// neither an internet connection nor a Groq account (and use none of the free limits).
import { createServer } from "node:http";

/*
  While `run` is going, the code talks to this fake Groq instead of the real one.

  `replies` has one entry per request, used in order (the last entry repeats):
    { status, headers, body }  answers like that. `body` is sent as JSON, or as it is when it is a string.
    "hang"                     never answers, to test the time limit.
  Or `replies` is a function, which is given the request (and its number, from 1) and returns one of the above,
  so the answer can depend on the question.
  `run` receives the list of requests the fake Groq got so far: { path, headers, body }, with body as a Buffer.
  Options: `apiKey` is the key the code sees (an empty text means "no key"), and `env` sets other settings.
*/
export async function withFakeGroq(replies, run, { apiKey = "test-key", env = {} } = {}) {
  const requests = [];
  const server = createServer((request, response) => {
    const chunks = [];
    request.on("data", (chunk) => chunks.push(chunk));
    request.on("end", () => {
      requests.push({ path: request.url, headers: request.headers, body: Buffer.concat(chunks) });
      const reply =
        typeof replies === "function"
          ? replies(requests.at(-1), requests.length)
          : replies[Math.min(requests.length, replies.length) - 1];
      if (reply === "hang") return;

      const { status = 200, headers = {}, body } = reply;
      response.writeHead(status, { "Content-Type": "application/json", ...headers });
      response.end(typeof body === "string" ? body : JSON.stringify(body));
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

  // The settings the code reads. The model and language settings are cleared unless a test sets them,
  // so a test never depends on what is set on the computer that runs it.
  const settings = {
    GROQ_BASE_URL: `http://127.0.0.1:${server.address().port}/openai/v1`,
    GROQ_API_KEY: apiKey,
    GROQ_WHISPER_MODEL: undefined,
    GROQ_AI_MODEL: undefined,
    TRANSCRIBE_LANGUAGE: undefined,
    ...env,
  };
  const saved = Object.fromEntries(Object.keys(settings).map((name) => [name, process.env[name]]));
  for (const [name, value] of Object.entries(settings)) setSetting(name, value);

  try {
    await run(requests);
  } finally {
    for (const [name, value] of Object.entries(saved)) setSetting(name, value);
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}

// Reads the form fields and the uploaded file out of a request the fake Groq received.
export function readForm(request) {
  return new Response(request.body, { headers: { "content-type": request.headers["content-type"] } }).formData();
}

// What the AI was asked, in a request the fake Groq received: { model, messages, ... }.
export function readQuestion(request) {
  return JSON.parse(request.body.toString());
}

// The text the AI was asked to answer: the last (user) message of the question.
export function readPrompt(request) {
  return readQuestion(request).messages.at(-1).content;
}

// Groq's reply when the AI answered with `answer` (an object, sent as JSON text; a string is sent as it is).
export function chatAnswer(answer, finishReason = "stop") {
  const content = typeof answer === "string" ? answer : JSON.stringify(answer);
  return { body: { choices: [{ message: { role: "assistant", content }, finish_reason: finishReason }] } };
}

function setSetting(name, value) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}
