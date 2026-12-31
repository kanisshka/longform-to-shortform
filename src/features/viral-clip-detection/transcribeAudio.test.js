// Automatic tests for Step 3 (transcript). A fake Groq server stands in for the real one, so these tests
// need no internet, no Groq account and use none of the free limits. They do need FFmpeg. Run them with:  node --test
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { getJobFolder, jobFileExists, readJobJson, writeJobJson } from "./jobStorage.js";
import { parseQuietMoments, planPieces, readSegments, transcribeAudio } from "./transcribeAudio.js";
import { withFakeGroq, readForm } from "./withFakeGroq.js";
import { withTempJob } from "./withTempJob.js";

// Two sounds an FFmpeg expression can describe: a steady tone, and a tone with a quiet gap of 2 seconds
// after every 4 seconds (so quiet at 4-6 s, 10-12 s, 16-18 s, ...).
const STEADY_TONE = "sin(2*PI*440*t)";
const TONE_WITH_GAPS = "if(lt(mod(t,6),4),sin(2*PI*440*t),0)";

// Makes audio.wav the way Step 2 does (16,000 samples a second, mono, 16-bit), and saves audio.json.
async function addTestAudio(jobId, seconds, expression) {
  execFileSync("ffmpeg", [
    "-v", "error", "-y",
    "-f", "lavfi", "-i", `aevalsrc='${expression}':s=16000:d=${seconds}`,
    "-ac", "1", "-c:a", "pcm_s16le",
    path.join(getJobFolder(jobId), "audio.wav"),
  ]);
  await writeJobJson(jobId, "audio.json", { audioFileName: "audio.wav", durationSeconds: seconds });
}

// What one segment of Groq's Whisper answer looks like. (Groq always sends 0 for no_speech_prob, even in silence.)
const segment = (start, end, text) => ({ id: 0, start, end, text, avg_logprob: -0.2, no_speech_prob: 0 });
const word = (start, end, text) => ({ word: text, start, end });
const groqAnswer = (segments, language = "English", words) => ({ body: { task: "transcribe", language, duration: 3, text: "", segments, ...(words && { words }) } });

// Saves an uploaded Ogg file in the job folder and reports how long it is, and where it is quiet (as FFmpeg hears it).
async function inspectOgg(jobId, bytes, name) {
  const file = path.join(getJobFolder(jobId), name);
  await writeFile(file, bytes);
  const duration = execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]);
  const { stderr } = spawnSync(
    "ffmpeg",
    ["-hide_banner", "-nostats", "-i", file, "-af", "silencedetect=noise=-30dB:d=0.3", "-f", "null", "-"],
    { encoding: "utf8" },
  );
  return { seconds: Number(duration.toString().trim()), quietMoments: parseQuietMoments(stderr) };
}

test("sends the squeezed audio to Groq and saves the transcript in the shape the later steps expect", async () => {
  await withTempJob(async (jobId) => {
    await addTestAudio(jobId, 50, STEADY_TONE);
    const answer = groqAnswer([
      segment(0, 1.2, " Hello there."),
      segment(1.2, 1.9, " [MUSIC]"), // a sound, not speech
      segment(2, 42, " Thank you"), // what Groq really answered for 40 seconds of silence: 2 words stretched over 40 s
      segment(42, 43, "   "), // nothing
      segment(45, 48, " Bye now."), // 2 words in 3 seconds is real speech: kept
    ], "English", [
      word(0, 0.5, " Hello"),
      word(0.5, 1.2, " there."),
      word(1.3, 1.8, " [MUSIC]"), // inside the dropped sound segment: dropped too
      word(10, 10.4, " Thank"), // inside the dropped "Thank you" stretch
      word(45.1, 45.6, " Bye"),
      word(45.58, 46, " now."), // overlaps the word before by 20 ms: cleaned
    ]);

    await withFakeGroq([answer], async (requests) => {
      const transcript = await transcribeAudio(jobId);

      assert.deepEqual(transcript, {
        language: "en",
        segments: [
          { start: 0, end: 1.2, text: "Hello there." },
          { start: 45, end: 48, text: "Bye now." },
        ],
        words: [
          { start: 0, end: 0.5, text: "Hello" },
          { start: 0.5, end: 1.2, text: "there." },
          { start: 45.1, end: 45.58, text: "Bye" },
          { start: 45.58, end: 46, text: "now." },
        ],
      });
      assert.deepEqual(await readJobJson(jobId, "transcript.json"), transcript);

      // What Groq received.
      assert.equal(requests.length, 1);
      assert.equal(requests[0].path, "/openai/v1/audio/transcriptions");
      assert.equal(requests[0].headers.authorization, "Bearer test-key");
      const form = await readForm(requests[0]);
      assert.equal(form.get("model"), "whisper-large-v3-turbo");
      assert.equal(form.get("response_format"), "verbose_json");
      assert.deepEqual(form.getAll("timestamp_granularities[]"), ["segment", "word"]);
      assert.equal(form.get("language"), "en");
      assert.equal(form.get("temperature"), "0");
      const file = form.get("file");
      assert.equal(file.name, "audio.ogg");
      const bytes = Buffer.from(await file.arrayBuffer());
      assert.equal(bytes.subarray(0, 4).toString(), "OggS"); // a real Ogg file...
      assert.ok(bytes.length < 300_000); // ...and far smaller than the 1.6 MB WAV it came from

      // The squeezed audio is only sent, never left behind in the job folder.
      assert.deepEqual((await readdir(getJobFolder(jobId))).sort(), ["audio.json", "audio.wav", "transcript.json"]);
    });
  });
});

test("a sentence ending in the middle of a line becomes the end of a line", async () => {
  await withTempJob(async (jobId) => {
    await addTestAudio(jobId, 4, STEADY_TONE);
    const words = [word(0, 0.5, " Just"), word(0.5, 1, " start."), word(1.5, 2, " Then"), word(2, 3, " learn.")];

    await withFakeGroq([groqAnswer([segment(0, 3, " Just start. Then learn.")], "English", words)], async () => {
      const { segments } = await transcribeAudio(jobId);
      assert.deepEqual(segments, [
        { start: 0, end: 1.2, text: "Just start." },
        { start: 1.5, end: 3, text: "Then learn." },
      ]);
    });
  });
});

test("uses the language and the model from the settings", async () => {
  await withTempJob(async (jobId) => {
    await addTestAudio(jobId, 2, STEADY_TONE);

    await withFakeGroq([groqAnswer([segment(0, 1, "Hola.")], "Spanish")], async (requests) => {
      const transcript = await transcribeAudio(jobId);

      const form = await readForm(requests[0]);
      assert.equal(form.get("model"), "whisper-large-v3");
      assert.equal(form.has("language"), false); // "auto": Whisper decides
      assert.equal(transcript.language, "Spanish"); // so the language comes from Groq's answer
    }, { env: { TRANSCRIBE_LANGUAGE: "auto", GROQ_WHISPER_MODEL: "whisper-large-v3" } });
  });

  await withTempJob(async (jobId) => {
    await addTestAudio(jobId, 2, STEADY_TONE);

    await withFakeGroq([groqAnswer([segment(0, 1, "Hola.")])], async (requests) => {
      const transcript = await transcribeAudio(jobId);

      assert.equal((await readForm(requests[0])).get("language"), "es");
      assert.equal(transcript.language, "es");
    }, { env: { TRANSCRIBE_LANGUAGE: "ES" } });
  });
});

test("says so when there is no speech, and saves no transcript", async () => {
  for (const segments of [[], [segment(0, 2, " [BLANK_AUDIO]"), segment(2, 3, " ♪")]]) {
    await withTempJob(async (jobId) => {
      await addTestAudio(jobId, 3, STEADY_TONE);

      await withFakeGroq([groqAnswer(segments)], async () => {
        await assert.rejects(transcribeAudio(jobId), /No speech was found in this video\./);
        assert.equal(await jobFileExists(jobId, "transcript.json"), false);
      });
    });
  }
});

test("reports an answer from Groq that is not in the expected shape", async () => {
  await withTempJob(async (jobId) => {
    await addTestAudio(jobId, 2, STEADY_TONE);

    await withFakeGroq([{ body: { text: "hi" } }], async () => {
      await assert.rejects(transcribeAudio(jobId), (error) => {
        assert.match(error.message, /did not have the list of speech segments/);
        assert.match(error.cause.message, /fields: text/);
        return true;
      });
    });
    await withFakeGroq([groqAnswer([{ text: "no times" }])], async () => {
      await assert.rejects(transcribeAudio(jobId), /speech segment this app could not read/);
    });
  });
});

test("reports a missing API key straight away, before doing any work", async () => {
  await withTempJob(async (jobId) => {
    // There is not even an audio.json: the key is checked first.
    await withFakeGroq([groqAnswer([])], async (requests) => {
      await assert.rejects(transcribeAudio(jobId), /GROQ_API_KEY.*\.env\.local/);
      assert.equal(requests.length, 0);
    }, { apiKey: "" });
  });
});

test("refuses a video longer than 2 hours, without contacting Groq", async () => {
  await withTempJob(async (jobId) => {
    await writeJobJson(jobId, "audio.json", { audioFileName: "audio.wav", durationSeconds: 3 * 60 * 60 });

    await withFakeGroq([groqAnswer([])], async (requests) => {
      await assert.rejects(transcribeAudio(jobId), /longer than 2 hours/);
      assert.equal(requests.length, 0);
    });
  });
});

test("passes on a clear message when Groq's free limit is used up", async () => {
  await withTempJob(async (jobId) => {
    await addTestAudio(jobId, 2, STEADY_TONE);

    const limit = { status: 429, headers: { "retry-after": "1500" }, body: { error: { message: "Rate limit reached" } } };
    await withFakeGroq([limit], async () => {
      // A wait of 25 minutes is longer than this test allows, so it stops and says when to come back.
      await assert.rejects(transcribeAudio(jobId, { maxWaitSeconds: 60 }), /free limit has been reached.*in about 25 minutes/);
      assert.equal(await jobFileExists(jobId, "transcript.json"), false); // nothing half-saved
    });
  });
});

test("when every model is full it waits for the time Groq names, tells the page, and then goes on", async () => {
  await withTempJob(async (jobId) => {
    await addTestAudio(jobId, 2, STEADY_TONE);
    await writeJobJson(jobId, "status.json", { state: "running", stage: "transcribing", pid: process.pid });
    const limit = { status: 429, headers: { "retry-after": "108" }, body: { error: { message: "Rate limit reached ... ASPH" } } };
    const waits = [];
    const labels = [];

    // Both models say "full" the first time (2 requests), then the next ask works.
    await withFakeGroq([limit, limit, groqAnswer([segment(0, 1, "Hello there.")])], async (requests) => {
      const transcript = await transcribeAudio(jobId, {
        sleepSeconds: async (seconds) => {
          waits.push(seconds);
          labels.push((await readJobJson(jobId, "status.json")).detail?.label);
        },
      });
      assert.equal(transcript.segments.length, 1);
      assert.deepEqual(waits, [109]); // Groq's 108 s, plus one second because Groq rounds down
      assert.match(labels[0], /We're very busy right now\. Waiting about 2 minutes/);
      assert.equal((await readJobJson(jobId, "status.json")).detail, undefined); // the note is gone afterwards

      const models = await Promise.all(requests.map(async (request) => (await readForm(request)).get("model")));
      assert.deepEqual(models, ["whisper-large-v3-turbo", "whisper-large-v3", "whisper-large-v3-turbo"]);
    });
  });
});

test("when the first model is full the same piece goes to the other model at once, without waiting", async () => {
  await withTempJob(async (jobId) => {
    await addTestAudio(jobId, 2, STEADY_TONE);
    const limit = { status: 429, headers: { "retry-after": "900" }, body: { error: { message: "Rate limit reached" } } };
    await withFakeGroq([limit, groqAnswer([segment(0, 1, "Hello there.")])], async (requests) => {
      const transcript = await transcribeAudio(jobId, { sleepSeconds: async () => assert.fail("must not wait") });
      assert.equal(transcript.segments.length, 1);
      const models = await Promise.all(requests.map(async (request) => (await readForm(request)).get("model")));
      assert.deepEqual(models, ["whisper-large-v3-turbo", "whisper-large-v3"]);
    });
  });
});

test("GROQ_WHISPER_MODEL keeps to one model, and a too-long request gets an honest message", async () => {
  await withTempJob(async (jobId) => {
    await addTestAudio(jobId, 2, STEADY_TONE);
    const tooLong = { status: 413, body: { error: { message: "Request too large for model x ... on seconds of audio per hour (ASPH): Limit 1800, Requested 2171" } } };
    await withFakeGroq([tooLong], async (requests) => {
      await assert.rejects(transcribeAudio(jobId), /longer than Groq's free limit of 30 minutes of audio per hour/);
      assert.equal(requests.length, 1);
    }, { env: { GROQ_WHISPER_MODEL: "my-model" } });
  });
});

test("a reply without words still gives a transcript, with an empty word list", async () => {
  await withTempJob(async (jobId) => {
    await addTestAudio(jobId, 5, STEADY_TONE);
    await withFakeGroq([groqAnswer([segment(0, 1, "Hi there.")])], async () => {
      const transcript = await transcribeAudio(jobId);
      assert.equal(transcript.segments.length, 1);
      assert.deepEqual(transcript.words, []);
    });
  });
});

test("cuts a very long audio into pieces at quiet moments, and keeps the times right", async () => {
  await withTempJob(async (jobId) => {
    // 20 seconds, quiet at 4-6 s, 10-12 s and 16-18 s. With these small limits it is cut into 3 pieces.
    // The first cut belongs at 6.67 s: the quiet stretch 4-6 s is close enough, so it moves to its middle, 5 s.
    // The second belongs at 13.33 s: no quiet stretch is within 2 s of it, so it stays.
    await addTestAudio(jobId, 20, TONE_WITH_GAPS);
    const replies = ["first", "second", "third"].map((text) => groqAnswer([segment(2, 3, text)], "English", [word(2.1, 2.5, text)]));

    await withFakeGroq(replies, async (requests) => {
      const { segments, words } = await transcribeAudio(jobId, { maxPieceSeconds: 12, searchSeconds: 2 });

      // The word times are moved by each piece's offset, just like the segments.
      assert.deepEqual(words.map((each) => each.text), ["first", "second", "third"]);
      for (const [index, expected] of [2.1, 7.1, 15.433].entries()) {
        assert.ok(Math.abs(words[index].start - expected) < 0.05, `word ${index} starts at ${words[index].start}`);
      }

      assert.equal(requests.length, 3);
      assert.deepEqual(segments.map((each) => each.text), ["first", "second", "third"]);

      // Groq's times (2 s into each piece, where there is sound) are moved to where each piece sits in the whole audio.
      for (const [index, expected] of [2, 7, 15.333].entries()) {
        assert.ok(Math.abs(segments[index].start - expected) < 0.05, `segment ${index} starts at ${segments[index].start}`);
      }

      // The pieces that were sent really are those stretches of the audio: each has the right length,
      // and its quiet gaps are where they should be (the middle of each gap, in seconds from the start of the piece).
      //   piece 1 is 0 s to 5 s:        a tone until 4 s, then quiet.
      //   piece 2 is 5 s to 13.33 s:    quiet until 6 s, tone until 10 s, quiet until 12 s, tone.
      //   piece 3 is 13.33 s to 20 s:   a tone until 16 s, quiet until 18 s, tone.
      const expectedPieces = [
        { seconds: 5, quietMoments: [4.5] },
        { seconds: 8.333, quietMoments: [0.5, 6] },
        { seconds: 6.667, quietMoments: [3.667] },
      ];
      for (const [index, request] of requests.entries()) {
        const file = (await readForm(request)).get("file");
        const piece = await inspectOgg(jobId, Buffer.from(await file.arrayBuffer()), `piece-${index}.ogg`);

        assert.ok(Math.abs(piece.seconds - expectedPieces[index].seconds) < 0.1, `piece ${index} is ${piece.seconds} s long`);
        assert.equal(piece.quietMoments.length, expectedPieces[index].quietMoments.length, `piece ${index} is quiet at ${piece.quietMoments}`);
        for (const [gap, expected] of expectedPieces[index].quietMoments.entries()) {
          assert.ok(Math.abs(piece.quietMoments[gap] - expected) < 0.15, `piece ${index} is quiet around ${piece.quietMoments[gap]} s`);
        }
      }
    });
  });
});

test("readSegments moves the times, rounds them, and drops the sound tags", () => {
  const reply = { segments: [segment(0.1, 0.4, " kept"), segment(1, 2, "(Bell)"), segment(2, 3, " [MUSIC] "), segment(3, 4, " also kept")] };

  assert.deepEqual(readSegments(reply, 0.2), [
    { start: 0.3, end: 0.6, text: "kept" }, // 0.1 + 0.2 is 0.30000000000000004 for a computer: rounded to 0.3
    { start: 3.2, end: 4.2, text: "also kept" },
  ]);
});

test("readSegments drops a few words stretched over a long silence, but not slow real speech", () => {
  const dropped = [
    segment(57, 97.5, " Thank you"), // what Groq really answered for 40 seconds of silence, music and hiss
    segment(127.5, 157.5, " Thank you."), // and for 20 seconds of silence at the end
  ];
  const kept = [
    segment(10, 19.6, " Now, on the ad side, these content become ads."), // the slowest long real segment found: 0.94 words a second
    segment(30, 33, " It's okay."), // slow, but short
    segment(40, 52, " Hello everyone and welcome to the show today."), // 8 words in 12 seconds
    segment(60, 68, " Thanks for watching!"), // 3 words in 8 seconds: 0.375 a second
  ];
  const wordsOf = (segments) => readSegments({ segments }, 0).map((each) => each.text);

  assert.deepEqual(wordsOf(dropped), []);
  assert.deepEqual(wordsOf(kept), kept.map((each) => each.text.trim()));
  // The edge: 8 seconds or longer with fewer than 0.3 words a second (2 words in 8 s is 0.25) is dropped, 3 words in 8 s is kept.
  assert.deepEqual(wordsOf([segment(0, 8, " Thank you.")]), []);
  assert.deepEqual(wordsOf([segment(0, 7.9, " Thank you.")]), ["Thank you."]);
});

const LIMITS = { maxPieceSeconds: 60, searchSeconds: 10 };

test("planPieces keeps audio that is short enough in one piece", () => {
  assert.deepEqual(planPieces(45, [20], LIMITS), [{ start: 0, end: 45 }]);
  assert.deepEqual(planPieces(60, [], LIMITS), [{ start: 0, end: 60 }]);
});

test("planPieces cuts a long audio into equal pieces when there are no quiet moments", () => {
  // 100 s: pieces may be up to 60 s, minus 2 x 10 s of room for the cuts to move = 40 s, so 3 pieces.
  assert.deepEqual(planPieces(100, [], LIMITS), [
    { start: 0, end: 33.333 },
    { start: 33.333, end: 66.667 },
    { start: 66.667, end: 100 },
  ]);
});

test("planPieces moves each cut to the closest quiet moment that is near enough", () => {
  // The even cuts are at 33.3 s and 66.7 s. Within 10 s of the first: 30 and 36 (36 is closer).
  // Within 10 s of the second: 70. The quiet moments at 10 and 95 are too far from any cut.
  assert.deepEqual(planPieces(100, [10, 30, 36, 70, 95], LIMITS), [
    { start: 0, end: 36 },
    { start: 36, end: 70 },
    { start: 70, end: 100 },
  ]);
  assert.deepEqual(planPieces(100, [10, 95], LIMITS), planPieces(100, [], LIMITS));
});

test("planPieces never makes a piece longer than the maximum, even when the cuts move as far as they can", () => {
  // The first cut moves 10 s earlier and the second 10 s later: the middle piece grows by 20 s, to 53.3 s.
  const pieces = planPieces(100, [23.34, 76.66], LIMITS);
  assert.deepEqual(pieces, [
    { start: 0, end: 23.34 },
    { start: 23.34, end: 76.66 },
    { start: 76.66, end: 100 },
  ]);
  assert.ok(pieces.every(({ start, end }) => end - start <= LIMITS.maxPieceSeconds));
});

test("planPieces always gives ordered pieces that cover the audio, none above the maximum", () => {
  // Many audio lengths, with quiet moments in all sorts of places (a fixed pseudo-random sequence, so the test is repeatable).
  let seed = 12345;
  const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;

  for (let trial = 0; trial < 300; trial++) {
    const duration = 61 + random() * 600;
    const quietMoments = Array.from({ length: Math.floor(random() * 40) }, () => random() * duration);
    const pieces = planPieces(duration, quietMoments, LIMITS);

    assert.equal(pieces[0].start, 0);
    assert.equal(pieces.at(-1).end, duration);
    for (const [index, { start, end }] of pieces.entries()) {
      assert.ok(end > start, `piece ${index} of a ${duration} s audio is empty or backwards`);
      assert.ok(end - start <= LIMITS.maxPieceSeconds, `piece ${index} of a ${duration} s audio is ${end - start} s long`);
      if (index > 0) assert.equal(start, pieces[index - 1].end);
    }
  }
});

test("parseQuietMoments returns the middle of each quiet stretch FFmpeg reports", () => {
  const ffmpegOutput = `
    [Parsed_silencedetect_0 @ 0000022b95ac6740] silence_start: 0
    [Parsed_silencedetect_0 @ 0000022b95ac6740] silence_end: 10.000063 | silence_duration: 10.000063
    [Parsed_silencedetect_0 @ 0000022b95ac6740] silence_start: 10.2
    [Parsed_silencedetect_0 @ 0000022b95ac6740] silence_end: 20 | silence_duration: 9.8
    [Parsed_silencedetect_0 @ 0000022b95ac6740] silence_start: 25.5
  `;
  // The last stretch has no end (the audio ends while it is still quiet), so it is skipped.
  assert.deepEqual(parseQuietMoments(ffmpegOutput), [(0 + 10.000063) / 2, (10.2 + 20) / 2]);
  assert.deepEqual(parseQuietMoments("no quiet moments here"), []);
});
