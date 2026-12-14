// Automatic tests for talking to Groq. A fake Groq server stands in for the real one,
// so these tests need no internet and no Groq account. Run them with:  node --test
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";
import { checkGroqKey, isGroqUnavailable, postToGroq } from "./groqRequest.js";
import { readForm, withFakeGroq } from "./withFakeGroq.js";

const ANSWER = { text: "hello" };
const OK = { body: ANSWER };

// Groq's real error answers look like this.
const errorReply = (status, message, headers = {}) => ({ status, headers, body: { error: { message, type: "error" } } });

// The tests must not really wait between tries.
const NO_WAITING = { backoffSeconds: [0, 0] };

// A web address where nothing is listening: start a server only to get a free port, then close it again.
async function addressWithNobodyListening() {
  const unused = createServer();
  await new Promise((resolve) => unused.listen(0, "127.0.0.1", resolve));
  const { port } = unused.address();
  await new Promise((resolve) => unused.close(resolve));
  return `http://127.0.0.1:${port}/openai/v1`;
}

test("sends the request with the API key and returns Groq's answer", async () => {
  await withFakeGroq([OK], async (requests) => {
    const answer = await postToGroq("/chat/completions", {
      body: '{"a":1}',
      headers: { "Content-Type": "application/json" },
    });

    assert.deepEqual(answer, ANSWER);
    assert.equal(requests.length, 1);
    assert.equal(requests[0].path, "/openai/v1/chat/completions");
    assert.equal(requests[0].headers.authorization, "Bearer test-key");
    assert.equal(requests[0].headers["content-type"], "application/json");
    assert.equal(requests[0].body.toString(), '{"a":1}');
  });
});

test("says how to add the API key when it is missing, and does not contact Groq", async () => {
  for (const apiKey of ["", "   "]) {
    await withFakeGroq([OK], async (requests) => {
      assert.throws(() => checkGroqKey(), /GROQ_API_KEY.*\.env\.local/);
      await assert.rejects(postToGroq("/x", {}), /GROQ_API_KEY.*\.env\.local/);
      assert.equal(requests.length, 0);
    }, { apiKey });
  }
});

test("a rejected API key is explained, and not tried again", async () => {
  await withFakeGroq([errorReply(401, "Invalid API Key")], async (requests) => {
    await assert.rejects(postToGroq("/x", NO_WAITING), (error) => {
      assert.match(error.message, /did not accept the API key/);
      assert.match(error.cause.message, /401.*Invalid API Key/); // Groq's own words are kept for debugging
      return true;
    });
    assert.equal(requests.length, 1);
  });
});

test("a short 'too many requests' wait is waited out, then the request is tried again", async () => {
  await withFakeGroq([errorReply(429, "Rate limit reached", { "retry-after": "0" }), OK], async (requests) => {
    assert.deepEqual(await postToGroq("/x", NO_WAITING), ANSWER);
    assert.equal(requests.length, 2);
  });
});

test("a long 'too many requests' wait is not waited out: it says when to come back", async () => {
  await withFakeGroq([errorReply(429, "Limit reached", { "retry-after": "1500" })], async (requests) => {
    await assert.rejects(postToGroq("/x", NO_WAITING), /free limit has been reached.*in about 25 minutes/);
    assert.equal(requests.length, 1);
  });
  await withFakeGroq([errorReply(429, "Limit reached", { "retry-after": "10000" })], async () => {
    await assert.rejects(postToGroq("/x", NO_WAITING), /in about 3 hours/);
  });
});

test("'too many requests' without a wait time is not tried again", async () => {
  await withFakeGroq([errorReply(429, "Limit reached")], async (requests) => {
    await assert.rejects(postToGroq("/x", NO_WAITING), /in a few minutes/);
    assert.equal(requests.length, 1);
  });
});

test("gives up after 3 tries when Groq keeps saying 'too many requests'", async () => {
  await withFakeGroq([errorReply(429, "Limit reached", { "retry-after": "0" })], async (requests) => {
    await assert.rejects(postToGroq("/x", NO_WAITING), /free limit has been reached/);
    assert.equal(requests.length, 3);
  });
});

test("a Groq hiccup (5xx) is tried again", async () => {
  await withFakeGroq([errorReply(503, "Over capacity"), OK], async (requests) => {
    assert.deepEqual(await postToGroq("/x", NO_WAITING), ANSWER);
    assert.equal(requests.length, 2);
  });
});

test("a file upload is sent again, complete, when the request is tried again", async () => {
  await withFakeGroq([errorReply(503, "Over capacity"), OK], async (requests) => {
    const form = new FormData();
    form.append("file", new Blob(["some audio bytes"], { type: "audio/ogg" }), "audio.ogg");
    form.append("model", "whisper-large-v3-turbo");

    assert.deepEqual(await postToGroq("/audio/transcriptions", { ...NO_WAITING, body: form }), ANSWER);

    assert.equal(requests.length, 2);
    for (const request of requests) {
      const received = await readForm(request);
      assert.equal(received.get("model"), "whisper-large-v3-turbo");
      assert.equal(received.get("file").name, "audio.ogg");
      assert.equal(await received.get("file").text(), "some audio bytes");
    }
  });
});

test("gives up after 3 tries when Groq keeps having problems", async () => {
  await withFakeGroq([errorReply(500, "Internal error")], async (requests) => {
    await assert.rejects(postToGroq("/x", NO_WAITING), /having problems right now/);
    assert.equal(requests.length, 3);
  });
});

test("explains the other errors, without trying again", async () => {
  const cases = [
    [errorReply(400, "file must be one of the following types"), /could not use this request: file must be one of/],
    [errorReply(403, "Forbidden"), /refused the request/],
    [errorReply(404, "model not found"), /does not offer the model.*GROQ_AI_MODEL.*GROQ_WHISPER_MODEL.*\.env\.local/],
    [errorReply(413, "Request too large"), /audio file is too big/],
    [errorReply(418, "I'm a teapot"), /unexpected error \(418\)/],
  ];
  for (const [reply, expected] of cases) {
    await withFakeGroq([reply], async (requests) => {
      await assert.rejects(postToGroq("/x", NO_WAITING), expected);
      assert.equal(requests.length, 1);
    });
  }
});

test("an error answer that is not JSON still gives a clear message", async () => {
  await withFakeGroq([{ status: 403, body: "<html>Access denied</html>" }], async () => {
    await assert.rejects(postToGroq("/x", NO_WAITING), (error) => {
      assert.match(error.message, /refused the request/);
      assert.match(error.cause.message, /Access denied/);
      return true;
    });
  });
});

test("a good answer that is not JSON is reported", async () => {
  await withFakeGroq([{ body: "this is not json" }], async () => {
    await assert.rejects(postToGroq("/x", NO_WAITING), /answer this app could not read/);
  });
});

test("tells the user when Groq cannot be reached, after 3 tries", async () => {
  await withFakeGroq([OK], async (requests) => {
    await assert.rejects(postToGroq("/x", NO_WAITING), (error) => {
      assert.match(error.message, /Could not reach Groq/);
      assert.ok(error.cause, "the technical reason is kept as the cause");
      return true;
    });
    assert.equal(requests.length, 0);
  }, { env: { GROQ_BASE_URL: await addressWithNobodyListening() } });
});

test("gives up when Groq takes too long, without trying again", async () => {
  await withFakeGroq(["hang"], async (requests) => {
    await assert.rejects(postToGroq("/x", { ...NO_WAITING, timeoutMs: 150 }), /took too long/);
    assert.equal(requests.length, 1);
  });
});

test("a Groq that cannot be used for now is told apart from a request that is wrong", async () => {
  // The fallbacks that need no AI step in only for these: the free limit is used up, Groq has trouble,
  // cannot be reached, or is too slow.
  const unavailable = [
    errorReply(429, "Limit reached", { "retry-after": "1500" }),
    errorReply(429, "Limit reached"),
    errorReply(503, "Over capacity"),
  ];
  for (const reply of unavailable) {
    await withFakeGroq([reply], async () => {
      await assert.rejects(postToGroq("/x", NO_WAITING), isGroqUnavailable);
    });
  }
  await withFakeGroq(["hang"], async () => {
    await assert.rejects(postToGroq("/x", { ...NO_WAITING, timeoutMs: 150 }), isGroqUnavailable);
  });
  await withFakeGroq([OK], async () => {
    await assert.rejects(postToGroq("/x", NO_WAITING), isGroqUnavailable);
  }, { env: { GROQ_BASE_URL: await addressWithNobodyListening() } });

  // Real mistakes must stay loud, so they are never hidden behind a fallback.
  const mistakes = [errorReply(400, "bad"), errorReply(401, "bad key"), errorReply(403, "no"), errorReply(404, "no model"), errorReply(413, "big")];
  for (const reply of mistakes) {
    await withFakeGroq([reply], async () => {
      await assert.rejects(postToGroq("/x", NO_WAITING), (error) => !isGroqUnavailable(error));
    });
  }
  await withFakeGroq([OK], async () => {
    await assert.rejects(postToGroq("/x", NO_WAITING), (error) => !isGroqUnavailable(error)); // no API key
  }, { apiKey: "" });
});

test("the API key never appears in an error message", async () => {
  const replies = [errorReply(401, "bad key"), errorReply(429, "limit"), errorReply(500, "oops"), errorReply(400, "bad")];
  for (const reply of replies) {
    await withFakeGroq([reply], async () => {
      await assert.rejects(postToGroq("/x", NO_WAITING), (error) => {
        assert.ok(!error.message.includes("test-key"));
        assert.ok(!String(error.cause?.message).includes("test-key"));
        return true;
      });
    });
  }
});
