import { postToGroq } from "./groqRequest.js";

/*
  The AI model that judges the clips, writes their titles and the hooks. It runs at Groq (free plan), so it works
  the same on any computer. GROQ_AI_MODEL in the file .env.local picks another model: Groq retires models from
  time to time, and the Llama models this app was first planned with are already gone from the free plan.
*/
const DEFAULT_MODEL = "openai/gpt-oss-120b";

// The gpt-oss models think before they answer. "low" keeps that short: the questions here are simple, and the
// thinking counts against the free limit and takes time.
const THINKING_EFFORT = "low";

// How a score looks in the AI's answers: a whole number from 1 to 10.
export const WORST_SCORE = 1;
export const BEST_SCORE = 10;

// A question that is not answered within this time is given up (see GroqUnavailableError).
const TIMEOUT_MS = 60 * 1000;

// The AI answered, but not in a way that can be used: cut off, not JSON, or not the shape that was asked for.
// (When the AI cannot be reached at all, that is a different error, see isGroqUnavailable in groqRequest.js.)
export class UnusableAnswerError extends Error {}

/*
  Asks the AI one question and returns its answer, which is always JSON.

  `system` and `user` are the question. The words "answer with JSON" must be in it: Groq refuses to answer in
  JSON otherwise. `check(answer)` looks at what came back and either returns the answer in its final form, or
  throws an Error whose message says in one sentence what is wrong with it ("It had 9 scores, but there are 10
  lines."). A wrong answer is asked for once more, with that sentence added, before we give up.
  Temperature 0 means the same question gets (nearly) the same answer.
  `maxTokens` limits how long the answer can be (a token is about three quarters of a word). The gpt-oss models
  also spend tokens on their thinking, and Groq counts the whole amount against the free limit per minute,
  so the number should be small, but never so small that the answer gets cut off.
*/
export async function askGroq({ system, user, maxTokens, check = (answer) => answer }) {
  let question = user;

  for (let attempt = 1; ; attempt++) {
    const reply = await postToGroq("/chat/completions", {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildRequest({ system, user: question, maxTokens })),
      timeoutMs: TIMEOUT_MS,
    });

    const choice = reply.choices?.[0];
    // Asking again would give the same long answer, so a cut-off answer is not tried a second time.
    if (choice?.finish_reason === "length") {
      throw new UnusableAnswerError("The AI's answer was cut off.");
    }

    try {
      return check(readJson(choice?.message?.content));
    } catch (error) {
      if (attempt === 2) {
        throw new UnusableAnswerError("The AI's answer could not be used.", { cause: error });
      }
      question = `${user}\n\nYour last answer could not be used. ${error.message} Answer again, with only the JSON.`;
    }
  }
}

function buildRequest({ system, user, maxTokens }) {
  const model = process.env.GROQ_AI_MODEL?.trim() || DEFAULT_MODEL;
  return {
    model,
    temperature: 0,
    max_completion_tokens: maxTokens,
    response_format: { type: "json_object" }, // Groq only lets the AI answer in valid JSON
    ...(model.startsWith("openai/gpt-oss") ? { reasoning_effort: THINKING_EFFORT } : {}),
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  };
}

function readJson(content) {
  try {
    return JSON.parse(content);
  } catch (error) {
    throw new Error("It was not valid JSON.", { cause: error });
  }
}

// A score must be a whole number from 1 to 10. Gives it back, or says what is wrong with it.
export function checkScore(value) {
  if (!Number.isInteger(value) || value < WORST_SCORE || value > BEST_SCORE) {
    throw new Error(`A score must be a whole number from ${WORST_SCORE} to ${BEST_SCORE}, but it was ${JSON.stringify(value)}.`);
  }
  return value;
}
