import assert from "node:assert/strict";
import { utimes, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { getJobFolder } from "../viral-clip-detection/jobStorage.js";
import { withTempJob } from "../viral-clip-detection/withTempJob.js";
import { removeStoredFiles, saveFiles } from "./files.js";

// Stands in for Supabase: rows and stored files are kept in memory.
function fakeSupabase(jobId) {
  const files = new Map();
  const rows = {
    videos: [{ id: jobId, owner_id: "me", cover_path: null }],
    shorts: [1, 2].map((rank) => ({ video_id: jobId, rank, video_path: null, cover_path: null })),
  };
  const from = (table) => {
    const filters = [];
    let values;
    const run = () => {
      const found = rows[table].filter((row) => filters.every(([key, value]) => row[key] === value));
      if (values) for (const row of found) Object.assign(row, values);
      return { data: found.map((row) => ({ ...row })), error: null };
    };
    const query = {
      select: () => query,
      update: (next) => ((values = next), query),
      eq: (key, value) => (filters.push([key, value]), query),
      maybeSingle: async () => ({ data: run().data[0] ?? null, error: null }),
      then: (resolve, reject) => Promise.resolve(run()).then(resolve, reject),
    };
    return query;
  };
  const storage = {
    from: () => ({
      upload: async (name, _body, { contentType }) => (files.set(name, contentType), { error: null }),
      list: async (folder) => ({ data: [...files.keys()].filter((name) => name.startsWith(`${folder}/`)).map((name) => ({ name: name.slice(folder.length + 1) })), error: null }),
      remove: async (names) => (names.forEach((name) => files.delete(name)), { error: null }),
    }),
  };
  return { files, rows, from, storage };
}

const makeFiles = async (jobId, ...names) => {
  for (const name of names) await writeFile(path.join(getJobFolder(jobId), name), "x");
};
const short = (rank, state, at) => ({ rank, state, made_at: at });

test("finished shorts and the video's picture are sent once, and again only when made again", async () => {
  await withTempJob(async (jobId) => {
    await makeFiles(jobId, "poster.jpg", "final-1.mp4", "cover-1.jpg");
    const db = fakeSupabase(jobId);
    const shorts = [short(1, "ready", "2026-01-01T00:00:00.000Z"), short(2, "making", null)];
    await saveFiles(jobId, db.rows.videos[0], shorts, db);

    const first = `me/${jobId}/short-1-${Date.parse("2026-01-01T00:00:00.000Z")}`;
    assert.deepEqual([...db.files], [[`me/${jobId}/cover.jpg`, "image/jpeg"], [`${first}.mp4`, "video/mp4"], [`${first}.jpg`, "image/jpeg"]]);
    assert.equal(db.rows.videos[0].cover_path, `me/${jobId}/cover.jpg`);
    assert.deepEqual([db.rows.shorts[0].video_path, db.rows.shorts[0].cover_path, db.rows.shorts[1].video_path], [`${first}.mp4`, `${first}.jpg`, null]);

    db.files.clear();
    await saveFiles(jobId, db.rows.videos[0], shorts, db);
    assert.equal(db.files.size, 0, "nothing new, nothing sent");

    db.files.set(`${first}.mp4`, "video/mp4");
    await utimes(path.join(getJobFolder(jobId), "final-1.mp4"), new Date(), new Date());
    await saveFiles(jobId, db.rows.videos[0], [short(1, "ready", "2026-01-02T00:00:00.000Z")], db);
    assert.deepEqual([...db.files.keys()].map((name) => name.endsWith(`${Date.parse("2026-01-02T00:00:00.000Z")}.mp4`) || name.endsWith(".jpg")), [true, true], "the old copy is gone");
  });
});

test("removing a video's copies can leave its picture", async () => {
  await withTempJob(async (jobId) => {
    await makeFiles(jobId, "poster.jpg", "final-1.mp4");
    const db = fakeSupabase(jobId);
    await saveFiles(jobId, db.rows.videos[0], [short(1, "ready", "2026-01-01T00:00:00.000Z")], db);

    await removeStoredFiles(jobId, db, { keepCover: true });
    assert.deepEqual([...db.files.keys()], [`me/${jobId}/cover.jpg`]);
    assert.equal(db.rows.shorts[0].video_path, null);

    await removeStoredFiles(jobId, db);
    assert.equal(db.files.size, 0);
    assert.equal(db.rows.videos[0].cover_path, null);
  });
});

const AT = "2026-01-01T00:00:00.000Z";
const bothReady = [short(1, "ready", AT), short(2, "ready", AT)];

test("a short that storage refuses does not stop the others, and is reported", async () => {
  await withTempJob(async (jobId) => {
    await makeFiles(jobId, "poster.jpg", "final-1.mp4", "final-2.mp4");
    const db = fakeSupabase(jobId);
    const { upload, list, remove } = db.storage.from();
    db.storage.from = () => ({ list, remove, upload: async (name, ...rest) => (name.includes("short-1-") ? { error: { message: "too big" } } : upload(name, ...rest)) });

    await assert.rejects(saveFiles(jobId, db.rows.videos[0], bothReady, db), /final-1.mp4 could not be uploaded: too big/);
    assert.equal(db.rows.shorts[0].video_path, null);
    assert.ok(db.rows.shorts[1].video_path);
  });
});

test("a short that is being made again, so its file is gone, is left for the next time without a complaint", async () => {
  await withTempJob(async (jobId) => {
    await makeFiles(jobId, "poster.jpg", "final-2.mp4");
    const db = fakeSupabase(jobId);
    await saveFiles(jobId, db.rows.videos[0], bothReady, db);
    assert.equal(db.rows.shorts[0].video_path, null);
    assert.ok(db.rows.shorts[1].video_path);
  });
});
