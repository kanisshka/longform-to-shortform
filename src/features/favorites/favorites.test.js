// Putting a heart on a short and taking it off, on a job folder made for the test. Run it with:  node --test
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";

// the job folders are looked for under the folder the app runs in, so the test runs in an empty one
const home = process.cwd();
const folder = await mkdtemp(path.join(tmpdir(), "favorites-"));
process.chdir(folder);
const { isFavorite, readFavorites, setFavorite } = await import("./favorites.js");
after(async () => {
  process.chdir(home);
  await rm(folder, { recursive: true, force: true });
});

test("a heart is kept, pressing it again changes nothing, and it can be taken off", async () => {
  const jobId = "00000000-0000-0000-0000-000000000001";
  await mkdir(path.join(folder, "storage", "jobs", jobId), { recursive: true });
  assert.equal(await isFavorite(jobId, 2), false);

  await setFavorite(jobId, 2, true, new Date("2026-12-28T10:00:00Z"));
  await setFavorite(jobId, 2, true, new Date("2026-12-28T11:00:00Z"));
  assert.equal(await isFavorite(jobId, 2), true);
  assert.deepEqual(await readFavorites(jobId), [{ rank: 2, addedAt: "2026-12-28T10:00:00.000Z" }]);

  await setFavorite(jobId, 2, false);
  await setFavorite(jobId, 2, false); // already off
  assert.deepEqual(await readFavorites(jobId), []);
});
