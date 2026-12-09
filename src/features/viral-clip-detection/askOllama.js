// The AI model that judges the clips. It runs on this computer, through Ollama.
const MODEL = "llama3.2:3b";

// How a score looks in the AI's answer: a whole number from 1 to 10.
export const SCORE_SCHEMA = { type: "integer", minimum: 1, maximum: 10 };

/*
  Asks the AI one question and returns its answer.

  `schema` describes the shape of the answer we want, for example { score: ... }.
  Ollama can then only answer in that shape, so the answer is always valid JSON.
  Temperature 0 means the same question always gets the same answer.
  `maxTokens` limits how long the answer can be (a token is about three quarters of a word).
*/
export async function askOllama({ system, user, schema, maxTokens }) {
  let response;
  try {
    response = await fetch(`${getOllamaUrl()}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        stream: false, // one complete answer, not word by word
        format: schema, // the shape the answer must have
        keep_alive: "10m", // keep the model in memory between questions, so it isn't reloaded each time
        options: { temperature: 0, num_predict: maxTokens },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    });
  } catch (error) {
    throw new Error("Could not reach Ollama. Check that the Ollama app is running.", { cause: error });
  }

  const answer = await response.json().catch(() => ({}));
  if (response.status === 404) {
    throw new Error(`The AI model ${MODEL} is not installed. Install it with: ollama pull ${MODEL}`);
  }
  if (!response.ok) {
    throw new Error("Ollama could not answer the question.", {
      cause: new Error(answer.error ?? `HTTP ${response.status}`),
    });
  }
  if (answer.done_reason === "length") {
    throw new Error("The AI's answer was cut off.");
  }

  try {
    return JSON.parse(answer.message.content);
  } catch (error) {
    throw new Error("The AI's answer could not be read.", { cause: error });
  }
}

// The schema asks for a whole number from 1 to 10. This double-checks that we got one.
export function checkScore(value) {
  if (!Number.isInteger(value) || value < 1 || value > 10) {
    throw new Error(`The AI gave a score that is not a whole number from 1 to 10: ${value}`);
  }
  return value;
}

// OLLAMA_HOST is the setting Ollama itself uses for where it runs, for example "127.0.0.1:11434".
// That address is also what we use when the setting is missing.
function getOllamaUrl() {
  const host = process.env.OLLAMA_HOST || "127.0.0.1:11434";
  return host.includes("://") ? host : `http://${host}`;
}
