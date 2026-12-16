/*
  Talking to Groq: the hosted service (free plan) that does our speech-to-text (transcribeAudio.js) and
  answers the AI questions (askGroq.js).

  Every request to Groq needs the same things, so they live here and each feature uses them:
  - The API key. It is read from the file .env.local on the server and never reaches the browser.
  - Waiting and trying again when Groq says "slow down" or has a short hiccup.
  - Error messages in plain English. The page shows them as they are.
*/

// Where Groq's API lives. GROQ_BASE_URL only exists so the automatic tests can talk to a fake Groq.
const DEFAULT_BASE_URL = "https://api.groq.com/openai/v1";

// One request is tried up to 3 times in total. Between the tries we wait 2 and then 5 seconds,
// but only for Groq's short hiccups (a 5xx error, or no connection for a moment).
const MAX_TRIES = 3;
const DEFAULT_BACKOFF_SECONDS = [2, 5];

// "Too many requests" (429) says how long to wait. A short wait (a per-minute limit) is worth waiting for.
// A long one means an hourly or daily limit is used up, so we stop and say when to come back.
const MAX_WAIT_SECONDS = 60;

// Uploading the audio and waiting for the text can take a while. After this, we give up.
const DEFAULT_TIMEOUT_MS = 5 * 60 * 1000;

/*
  Groq cannot be used right now, and the request itself is not to blame: the free limit is used up, Groq cannot be
  reached, it took too long, or it has trouble of its own. Code that has a fallback which needs no AI (see
  withoutAI.js) catches this kind of error. Every other error (a wrong key, a wrong request, an answer that cannot be
  used) is a real problem to fix, so it is a plain Error and is never hidden behind a fallback.
*/
export class GroqUnavailableError extends Error {
  // `waitSeconds` is set when Groq said "too many requests" and told how long to wait (so the caller may wait or try something else).
  constructor(message, { cause, waitSeconds = null } = {}) {
    super(message, { cause });
    this.waitSeconds = waitSeconds;
  }
}

export function isGroqUnavailable(error) {
  return error instanceof GroqUnavailableError;
}

// Returns the API key, or explains how to add it. Call this before doing any work that needs Groq,
// so a missing key is reported straight away and not after minutes of work.
export function checkGroqKey() {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "The Groq API key is missing. Add a line GROQ_API_KEY=your-key to the file .env.local in the project folder, then restart the app.",
    );
  }
  return apiKey;
}

/*
  Sends one request to Groq and returns its answer as JSON.

  `path` says what we ask for, for example "/audio/transcriptions".
  `body` is what we send (a FormData for audio, or a JSON string); `headers` are any extra headers it needs.
  A failure throws an Error whose message is plain English. The details are kept in its `cause`.
*/
export async function postToGroq(
  path,
  { body, headers = {}, timeoutMs = DEFAULT_TIMEOUT_MS, backoffSeconds = DEFAULT_BACKOFF_SECONDS, maxWaitSeconds = MAX_WAIT_SECONDS, onWait } = {},
) {
  let waitedSeconds = 0; // the time spent waiting for a "too many requests" limit, in all tries of this request
  const apiKey = checkGroqKey();

  for (let attempt = 1; ; attempt++) {
    const isLastTry = attempt === MAX_TRIES;
    const hiccupWait = backoffSeconds[attempt - 1] ?? 0;

    let reply;
    try {
      reply = await sendOnce(path, apiKey, { body, headers, timeoutMs });
    } catch (error) {
      // A request that ran out of time is not tried again: every wait would be as long as the first.
      if (error.name === "TimeoutError") {
        throw new GroqUnavailableError("Groq took too long to answer. Try again in a moment.", { cause: error });
      }
      if (isLastTry) {
        throw new GroqUnavailableError("Could not reach Groq. Check the internet connection and try again.", { cause: error });
      }
      await sleep(hiccupWait);
      continue;
    }

    if (reply.ok) {
      try {
        return JSON.parse(reply.text);
      } catch (error) {
        throw new Error("Groq sent an answer this app could not read.", { cause: error });
      }
    }

    // From here on, Groq answered with an error.
    const groqMessage = readGroqMessage(reply.text);
    const cause = new Error(`Groq replied ${reply.status}: ${groqMessage}`);

    if (reply.status === 429) {
      const waitSeconds = readSeconds(reply.retryAfter);
      // `maxWaitSeconds` is the most this request may spend waiting in total. Groq's number is rounded down, so a second is added.
      // Normally a wait uses up one of the 3 tries. A caller that allows long waits (the speech-to-text, which may have to
      // wait for the hourly limit to refill) can wait as often as it needs inside that time: the request is fine, only the limit is used up.
      const patient = maxWaitSeconds > MAX_WAIT_SECONDS;
      if (waitSeconds !== null && waitedSeconds + waitSeconds + 1 <= maxWaitSeconds && (patient || !isLastTry)) {
        waitedSeconds += waitSeconds + 1;
        await onWait?.(waitSeconds + 1);
        await sleep(waitSeconds + 1);
        if (patient) attempt--;
        continue;
      }
      throw new GroqUnavailableError(limitReachedMessage(waitSeconds), { cause, waitSeconds });
    }

    if (reply.status >= 500) {
      if (isLastTry) throw new GroqUnavailableError(explainStatus(reply.status, groqMessage), { cause });
      await sleep(hiccupWait);
      continue;
    }

    throw new Error(explainStatus(reply.status, groqMessage), { cause });
  }
}

// Sends the request once and reads the whole answer. Reading it here means the time limit
// and any dropped connection are handled in one place, whether they happen while sending or receiving.
async function sendOnce(path, apiKey, { body, headers, timeoutMs }) {
  const response = await fetch(getGroqUrl(path), {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, ...headers },
    body,
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await response.text();
  return { ok: response.ok, status: response.status, retryAfter: response.headers.get("retry-after"), text };
}

function getGroqUrl(path) {
  const baseUrl = (process.env.GROQ_BASE_URL?.trim() || DEFAULT_BASE_URL).replace(/\/+$/, "");
  return `${baseUrl}${path}`;
}

// Groq's errors look like {"error": {"message": "...", "type": "..."}}. Returns the message,
// or the start of the raw text when the answer is not in that shape.
function readGroqMessage(text) {
  try {
    const message = JSON.parse(text)?.error?.message;
    if (typeof message === "string") return message;
  } catch {
    // Not JSON, so fall through to the raw text.
  }
  return text.trim().slice(0, 300);
}

// The "retry-after" header is a number of seconds. Returns null when it is missing or not a number.
function readSeconds(headerValue) {
  const seconds = Number(headerValue);
  return headerValue !== null && headerValue !== "" && Number.isFinite(seconds) && seconds >= 0 ? seconds : null;
}

function limitReachedMessage(waitSeconds) {
  const when = waitSeconds === null ? "in a few minutes" : `in about ${describeWait(waitSeconds)}`;
  return `Groq's free limit has been reached for now. Try again ${when}.`;
}

function describeWait(seconds) {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  if (minutes < 120) return minutes === 1 ? "1 minute" : `${minutes} minutes`;
  return `${Math.ceil(minutes / 60)} hours`;
}

// What to tell the user for each kind of error Groq can answer with.
function explainStatus(status, groqMessage) {
  if (status === 401) {
    return "Groq did not accept the API key. Check GROQ_API_KEY in the file .env.local, then restart the app.";
  }
  if (status === 403) {
    return "Groq refused the request. The account or the API key may not be allowed to do this.";
  }
  if (status === 404) {
    // Groq retires models from time to time, so a model that worked once can disappear.
    return "Groq does not offer the model this app asked for. Set GROQ_AI_MODEL (the AI) or GROQ_WHISPER_MODEL (the speech-to-text) in the file .env.local to a model your Groq account offers, then restart the app.";
  }
  if (status === 413) {
    // Groq's free plan allows a number of seconds of audio per hour, and one request can never be more than that.
    const limit = Number(/Limit (\d+)/.exec(groqMessage)?.[1]);
    if (/seconds of audio per hour/i.test(groqMessage) && limit > 0) {
      return `This part of the video is longer than Groq's free limit of ${Math.round(limit / 60)} minutes of audio per hour, so it cannot be sent in one piece.`;
    }
    return "The audio file is too big for Groq's upload limit.";
  }
  if (status === 400) {
    return `Groq could not use this request: ${groqMessage}`;
  }
  if (status >= 500) {
    return "Groq is having problems right now. Try again in a few minutes.";
  }
  return `Groq answered with an unexpected error (${status}).`;
}

function sleep(seconds) {
  return new Promise((resolve) => setTimeout(resolve, seconds * 1000));
}
