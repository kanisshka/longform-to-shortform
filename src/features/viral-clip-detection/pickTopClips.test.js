// Automatic tests for choosing the top clips and writing their titles. Run them with:  node --test
// The AI that writes the titles is replaced by a made-up one, so no Ollama is needed.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readJobJsonIfExists, writeJobJson } from "./jobStorage.js";
import { chooseTopClips, pickTopClips } from "./pickTopClips.js";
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

test("keeps at most 5 clips", () => {
  const sevenClips = Array.from({ length: 7 }, (_, index) => clip(index * 30, index * 30 + 25, 90 - index));
  assert.equal(chooseTopClips(sevenClips).length, 5);
  assert.equal(chooseTopClips(sevenClips, 2).length, 2);
});

test("gives fewer than 5 when not enough clips fit without overlapping", () => {
  const top = chooseTopClips([clip(0, 25, 90), clip(10, 35, 89), clip(20, 45, 88)]);
  assert.deepEqual(startsOf(top), [0]);
});

test("on equal scores, the better opening goes first", () => {
  const top = chooseTopClips([clip(0, 25, 90, 7), clip(30, 55, 90, 10), clip(60, 85, 90, 8)]);
  assert.deepEqual(startsOf(top), [30, 60, 0]);
});

test("on equal scores and openings, the earlier clip goes first, and then the shorter one", () => {
  const top = chooseTopClips([clip(60, 85, 90), clip(0, 25, 90), clip(30, 90, 90), clip(30, 55, 90)]);
  assert.deepEqual(startsOf(top), [0, 30, 60]);
  assert.equal(top[1].end, 55); // the short version of the clip that starts at 30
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

test("writes a title for the 5 top clips only, and saves them in clips.json", async () => {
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

    // Seven clips were scored, so only the best five (the starts 180, 150, 120, 90, 60) get a title.
    assert.deepEqual(asked, ["Long text at 180", "Long text at 150", "Long text at 120", "Long text at 90", "Long text at 60"]);
    assert.deepEqual(progress.map(({ done }) => done), [1, 2, 3, 4, 5]);
    assert.ok(progress.every(({ total }) => total === 5));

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
    assert.deepEqual(startsOf(result.clips), [180, 150, 120, 90, 60]);
  });
});

test("if the AI fails, nothing is saved, so trying again starts clean", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId);

    await assert.rejects(
      pickTopClips(jobId, {
        writeTitle: async () => {
          throw new Error("Could not reach Ollama. Check that the Ollama app is running.");
        },
      }),
      /Could not reach Ollama/,
    );

    assert.equal(await readJobJsonIfExists(jobId, "clips.json"), null);
  });
});
