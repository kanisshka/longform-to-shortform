// Automatic tests for the plain-language error messages. Run them with:  node --test
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { friendlyMessage } from "./friendlyMessage.js";
import { writeStatus, readStatus } from "../viral-clip-detection/jobStatus.js";
import { withTempJob } from "../viral-clip-detection/withTempJob.js";

// Words a person without technical knowledge would not understand, or that give away how the product is built.
const TECHNICAL = /ffmpeg|ffprobe|libopus|yt-dlp|groq|whisper|json|api\b|\bapi key|\.env|env\.local|onnx|stderr|stack|exception|http|\b4\d\d\b|\b5\d\d\b|path|\bpid\b|undefined|null|NaN|server|localhost|README|install|model|token/i;

test("known problems get a short plain sentence that says what to do next", () => {
  const cases = [
    ["No speech was found in this video.", /speaking/],
    ["This video has no sound, so there is nothing to transcribe.", /no sound/],
    ["This file has no video track.", /different file/],
    ["The server stopped before this finished. Try again.", /interrupted/],
    ["No clips were found.", /good moments/],
    ["ffmpeg was not found. Check that FFmpeg is installed and on the PATH.", /video tools/],
    ["Groq replied 429: Rate limit reached", /busy/],
    ["Could not reach Groq. Check the internet connection and try again.", /connect/],
    ["Groq's answer did not have the list of speech segments this app expects.", /answer we couldn't use/],
    ["GROQ_API_KEY is missing. Add it to .env.local", /smart tools/],
    ["That hook does not exist.", /couldn't find that/],
    ["Upload incomplete: expected 100 bytes, received 40", /save your video/],
  ];
  for (const [raw, expected] of cases) {
    const shown = friendlyMessage(new Error(raw));
    assert.match(shown, expected, raw);
    assert.doesNotMatch(shown, TECHNICAL, `"${shown}" is still technical`);
  }
});

test("a message nobody planned for is never shown: a general sentence is shown instead, matching the step when it is known", () => {
  const odd = new Error("TypeError: Cannot read properties of undefined (reading 'start') at C:\\app\\src\\x.js:12");
  const general = friendlyMessage(odd);
  assert.equal(general, "Something went wrong on our side. Please try again.");
  assert.doesNotMatch(general, TECHNICAL);
  assert.match(friendlyMessage(odd, { stage: "transcribing" }), /speech in your video into text/);
  assert.match(friendlyMessage(odd, { stage: "rating" }), /best moments/);
  assert.equal(friendlyMessage(undefined), general);
  assert.equal(friendlyMessage(""), general);
});

test("an error made on purpose for the user is passed on as it is", () => {
  const made = Object.assign(new Error("This video is private."), { userFacing: true });
  assert.equal(friendlyMessage(made), "This video is private.");
});

test("every message every step can fail with is plain once it has been through the page's door", async () => {
  // All the real messages in the code: every `new Error("...")` text. None may reach the page in a technical form.
  const found = [];
  (function walk(folder) {
    for (const name of readdirSync(folder)) {
      const full = path.join(folder, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.js$/.test(name) && !/\.test\.js$/.test(name)) {
        for (const match of readFileSync(full, "utf8").matchAll(/new Error\(\s*([`"'])((?:(?!\1)[^\\]|\\.)*)\1/g)) found.push(match[2]);
      }
    }
  })(path.join(import.meta.dirname, ".."));
  assert.ok(found.length > 40, "the search found the messages");
  for (const raw of found) {
    const shown = friendlyMessage(new Error(raw.replace(/\$\{[^}]*\}/g, "5")));
    assert.doesNotMatch(shown, TECHNICAL, `"${raw}" would show "${shown}"`);
  }
});

test("the page is given the plain sentence, while the real error stays in the file", async () => {
  await withTempJob(async (jobId) => {
    const original = console.error;
    const logged = [];
    console.error = (...args) => logged.push(args.join(" "));
    try {
      await writeStatus(jobId, { state: "failed", stage: "transcribing", error: "Groq replied 429: Rate limit reached for model whisper-large-v3-turbo" });
    } finally {
      console.error = original;
    }
    const seen = await readStatus(jobId);
    assert.equal(seen.state, "failed");
    assert.match(seen.error, /busy/);
    assert.doesNotMatch(seen.error, TECHNICAL);
    assert.ok(logged.some((line) => /Rate limit reached/.test(line)), "the real error is in the server log");
  });
});
