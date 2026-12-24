// Automatic tests for choosing the top clips and writing their titles. Run them with:  node --test
// The AI that writes the titles is replaced by a made-up one, so no AI is needed.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readJobJsonIfExists, writeJobJson } from "./jobStorage.js";
import { chooseTopClips, MAX_CLIPS, MIN_CLIP_SCORE, pickTopClips } from "./pickTopClips.js";
import { withTempJob } from "./withTempJob.js";

// A scored clip (viral score 0 to 100). Only the fields the ranking looks at matter here.
function clip(start, end, viralScore, hook = 8) {
  return { start, end, viralScore, hook };
}

function startsOf(clips) {
  return clips.map(({ start }) => start);
}

test("puts the best score first and numbers the clips from 1", () => {
  const top = chooseTopClips([clip(0, 25, 75), clip(30, 55, 90), clip(60, 85, 80)]);
  assert.deepEqual(startsOf(top), [30, 60, 0]);
  assert.deepEqual(top.map(({ rank }) => rank), [1, 2, 3]);
});

test("keeps the rating's other fields", () => {
  const [first] = chooseTopClips([clip(0, 25, 90)]);
  assert.deepEqual(first, { rank: 1, start: 0, end: 25, viralScore: 90, hook: 8 });
});

test("drops a clip that overlaps a better one", () => {
  // The 0-23 clip is best. The 15-38 clip overlaps it, and 0-49 contains it, so both go.
  const top = chooseTopClips([clip(0, 23, 90), clip(0, 49, 89), clip(15, 38, 88), clip(26, 49, 87)]);
  assert.deepEqual(startsOf(top), [0, 26]);
});

test("keeps a clip that only touches a better one", () => {
  const top = chooseTopClips([clip(0, 25, 90), clip(25, 50, 80)]);
  assert.deepEqual(startsOf(top), [0, 25]);
});

test("a worse clip is kept when the better one it overlapped was itself dropped", () => {
  // B overlaps A (the best), so B is dropped. C overlaps only B, so C stays.
  const top = chooseTopClips([clip(0, 30, 90), clip(20, 50, 85), clip(40, 70, 80)]);
  assert.deepEqual(startsOf(top), [0, 40]);
});

test("keeps the 10 best clips at most, unless the caller sets another limit", () => {
  const twelveClips = Array.from({ length: 12 }, (_, index) => clip(index * 30, index * 30 + 25, 95 - index));
  assert.equal(MAX_CLIPS, 10);
  assert.deepEqual(startsOf(chooseTopClips(twelveClips)), startsOf(twelveClips.slice(0, 10)));
  assert.equal(chooseTopClips(twelveClips, 2).length, 2);
  assert.equal(chooseTopClips(twelveClips, 20).length, 12);
});

test("clips below the minimum score are left out, so a video with two good moments gets two clips", () => {
  const clips = [clip(0, 25, 80), clip(30, 55, 65), clip(60, 85, 55), clip(90, 115, 49), clip(120, 145, 20)];
  assert.deepEqual(startsOf(chooseTopClips(clips)), [0, 30, 60]); // clips from 50 up are kept, below 50 they are left out
  assert.equal(MIN_CLIP_SCORE, 50);
  assert.deepEqual(startsOf(chooseTopClips([clip(0, 25, 50), clip(30, 55, 49)])), [0]); // 50 is good enough, 49 is not
});

test("when nothing reaches the minimum, the single best clip is still offered", () => {
  const top = chooseTopClips([clip(0, 25, 30), clip(30, 55, 40), clip(60, 85, 20)]);
  assert.deepEqual(startsOf(top), [30]);
  assert.deepEqual(chooseTopClips([]), []);
});

test("gives fewer than the limit when not enough clips fit without overlapping", () => {
  const top = chooseTopClips([clip(0, 25, 90), clip(10, 35, 89), clip(20, 45, 88)]);
  assert.deepEqual(startsOf(top), [0]);
});

test("on equal scores, the better opening goes first", () => {
  const top = chooseTopClips([clip(0, 25, 90, 7), clip(30, 55, 90, 10), clip(60, 85, 90, 8)]);
  assert.deepEqual(startsOf(top), [30, 60, 0]);
});

test("on equal scores and openings, the longer clip goes first, and then the earlier one", () => {
  const top = chooseTopClips([clip(95, 120, 90), clip(0, 25, 90), clip(30, 90, 90), clip(30, 55, 90)]);
  assert.deepEqual(startsOf(top), [30, 0, 95]);
  assert.equal(top[0].end, 90); // the long version of the clip that starts at 30
});

test("does not change the list it is given", () => {
  const ratings = [clip(30, 55, 70), clip(0, 25, 90)];
  chooseTopClips(ratings);
  assert.deepEqual(startsOf(ratings), [30, 0]);
});

test("no clips means no top clips", () => {
  assert.deepEqual(chooseTopClips([]), []);
});

// Saves the files that Step 6 would have saved: seven scored clips, and the candidates they came from.
async function prepareJob(jobId) {
  const starts = [0, 30, 60, 90, 120, 150, 180];
  await writeJobJson(jobId, "audio.json", { audioFileName: "audio.wav", durationSeconds: 210 });
  await writeJobJson(jobId, "candidates.json", {
    candidates: starts.flatMap((start) => [
      { start, end: start + 20, opening: "x", text: `Short text at ${start}` },
      { start, end: start + 25, opening: "x", text: `Long text at ${start}` },
    ]),
  });
  await writeJobJson(jobId, "ratings.json", {
    ratings: starts.map((start, index) => clip(start, start + 25, 70 + index)), // the later, the better
  });
}

test("writes a title for every clip that is offered, and only those, and saves them in clips.json", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId);
    const asked = [];
    const progress = [];

    const result = await pickTopClips(jobId, {
      writeTitle: async (text) => {
        asked.push(text);
        return { title: `Title of: ${text}`, reason: "A reason." };
      },
      onProgress: (state) => progress.push(state),
    });

    // Seven clips were scored (70-76), all good enough and none overlapping, so all seven get a title, best first.
    assert.deepEqual(asked, [180, 150, 120, 90, 60, 30, 0].map((start) => `Long text at ${start}`));
    assert.deepEqual(progress.map(({ done }) => done), [1, 2, 3, 4, 5, 6, 7]);
    assert.ok(progress.every(({ total }) => total === 7));

    assert.equal(result.durationSeconds, 210);
    assert.deepEqual(result.clips[0], {
      rank: 1,
      start: 180,
      end: 205,
      viralScore: 76,
      hook: 8,
      title: "Title of: Long text at 180",
      reason: "A reason.",
    });
    assert.deepEqual(startsOf(result.clips), [180, 150, 120, 90, 60, 30, 0]);
  });
});

test("a video with more good moments than its plan allows gets titles for the best 10 only", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId);
    const clips = Array.from({ length: 14 }, (_, index) => ({ start: index * 30, end: index * 30 + 25 }));
    await writeJobJson(jobId, "candidates.json", { candidates: clips.map((c) => ({ ...c, opening: "x", text: `Text at ${c.start}` })) });
    await writeJobJson(jobId, "ratings.json", { ratings: clips.map((c, index) => clip(c.start, c.end, 60 + index)) });

    const asked = [];
    const result = await pickTopClips(jobId, { writeTitle: async (text) => (asked.push(text), { title: "T", reason: "R." }) });

    assert.equal(result.clips.length, 10);
    assert.equal(asked.length, 10);
    assert.equal(result.clips.at(-1).viralScore, 64); // 73 down to 64: the four weakest are left out
  });
});

// Runs pickTopClips on made-up clips. `problems` says what the AI finds wrong with the text of a clip.
async function pick(clips, problems) {
  let result;
  const asked = [];
  await withTempJob(async (jobId) => {
    await writeJobJson(jobId, "audio.json", { audioFileName: "audio.wav", durationSeconds: 600 });
    await writeJobJson(jobId, "candidates.json", { candidates: clips.map((c) => ({ ...c, opening: "x", text: `${c.start}-${c.end}` })) });
    await writeJobJson(jobId, "ratings.json", { ratings: clips });
    await writeJobJson(jobId, "transcript.json", { segments: clips.map((c) => ({ start: c.end, end: c.end + 1, text: `after ${c.end}` })) });
    result = await pickTopClips(jobId, {
      writeTitle: async (text, after) => {
        asked.push({ text, after });
        return { title: text, reason: "R.", ...(problems[text] && { problem: problems[text] }) };
      },
    });
  });
  return { offered: result.clips.map(({ title }) => title), ranks: result.clips.map(({ rank }) => rank), asked };
}

test("a clip that does not make sense on its own is left out, and the next best is tried", async () => {
  const clips = [clip(0, 40, 90), clip(100, 140, 80), clip(200, 240, 70)];
  const { offered, ranks, asked } = await pick(clips, { "0-40": "promo" });
  assert.deepEqual(offered, ["100-140", "200-240"]);
  assert.deepEqual(ranks, [1, 2]);
  assert.ok(asked[0].after.startsWith("after 40")); // the AI is shown what is said after the clip
});

test("a longer clip from the same start is tried when the shorter one stops too early, and not when its start is the problem", async () => {
  const clips = [clip(0, 40, 90), clip(0, 70, 85), clip(100, 140, 80), clip(100, 170, 75)];
  const { offered, asked } = await pick(clips, { "0-40": "end", "100-140": "start" });
  assert.deepEqual(offered, ["0-70"]);
  assert.deepEqual(asked.map(({ text }) => text), ["0-40", "0-70", "100-140"]);
});

test("when every clip is left out, the best one is still offered", async () => {
  const { offered } = await pick([clip(0, 40, 90), clip(100, 140, 80)], { "0-40": "start", "100-140": "promo" });
  assert.deepEqual(offered, ["0-40"]);
});

test("the AI is asked about 20 clips at most on the free plan", async () => {
  const clips = Array.from({ length: 30 }, (_, index) => clip(index * 100, index * 100 + 40, 95 - index));
  const problems = Object.fromEntries(clips.map((c) => [`${c.start}-${c.end}`, "start"]));
  assert.equal((await pick(clips, problems)).asked.length, 20);
});

test("if the AI fails, nothing is saved, so trying again starts clean", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId);

    await assert.rejects(
      pickTopClips(jobId, {
        writeTitle: async () => {
          throw new Error("Could not reach Groq. Check the internet connection and try again.");
        },
      }),
      /Could not reach Groq/,
    );

    assert.equal(await readJobJsonIfExists(jobId, "clips.json"), null);
  });
});
