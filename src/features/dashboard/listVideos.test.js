// What the dashboard shows for each kind of video, on job folders made for the test. Run it with:  node --test
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";

// the job folders are looked for under the folder the app runs in, so the test runs in an empty one
const home = process.cwd();
const folder = await mkdtemp(path.join(tmpdir(), "dashboard-"));
process.chdir(folder);
const { getDashboard } = await import("./listVideos.js");
after(async () => {
  process.chdir(home);
  await rm(folder, { recursive: true, force: true });
});

const now = new Date("2026-12-28T12:00:00Z");
const id = (n) => `00000000-0000-0000-0000-00000000000${n}`;

async function makeVideo(n, files) {
  const job = path.join(folder, "storage", "jobs", id(n));
  await mkdir(job, { recursive: true });
  const all = { "job.json": { originalFileName: `video ${n}.mp4`, videoFileName: "video.mp4", uploadedAt: `2026-12-28T0${n}:00:00Z`, expiresAt: "2026-12-29T12:00:00Z" }, ...files };
  for (const [name, content] of Object.entries(all)) await writeFile(path.join(job, name), typeof content === "string" ? content : JSON.stringify(content));
}

const clips = { durationSeconds: 600, clips: [{ rank: 1, title: "First", start: 10, end: 40 }, { rank: 2, title: "Second", start: 100.5, end: 130.5 }] };
const scores = { clips: [{ rank: 1, score: 40 }, { rank: 2, score: 90 }] };
const done = { state: "done" };
const made = (rank) => ({ [`final-${rank}-status.json`]: done, [`final-${rank}.mp4`]: "video" });

test("every kind of video is shown the way the dashboard expects", async () => {
  await makeVideo(1, { "status.json": done, "clips.json": clips, "viral-score.json": scores, ...made(1), ...made(2), "cover-2.jpg": "picture" });
  await makeVideo(2, { "status.json": { state: "failed", stage: "rating", error: "boom" } });
  await makeVideo(3, {}); // added, never started
  await makeVideo(4, { "expired.json": {} });
  await makeVideo(5, { "status.json": { state: "running", stage: "finding", pid: process.pid } });
  await makeVideo(6, { "status.json": "{ damaged" });

  const logged = console.error;
  console.error = () => {}; // the damaged folder is reported, which is wanted but not for the test's output
  const { projects, job, returning } = await getDashboard(now).finally(() => (console.error = logged));

  assert.deepEqual(projects.map((project) => project.id), [id(2), id(1)]); // newest first; new, expired, working and damaged left out
  assert.deepEqual(job, { title: "Your video", percent: 30, step: 1 });
  assert.equal(returning, true);

  const [failed, ready] = projects;
  assert.deepEqual(failed.shorts, []);
  assert.ok(failed.problem.length > 0);
  assert.equal(ready.duration, 600);
  assert.equal(ready.added, "today");
  assert.equal(ready.deletesIn, "24 hours");
  assert.equal(ready.problem, undefined);
  assert.deepEqual(ready.shorts.map((short) => [short.id, short.length]), [[2, 30], [1, 30]]); // best first
  assert.match(ready.shorts[0].image, /\/clips\/2\/final\/cover\?w=480&v=\d+$/);
  assert.equal(ready.shorts[1].image, ready.shorts[1].frame); // no cover: the wide picture
  assert.match(ready.shorts[0].frame, /\/clips\/2\/frame\?v=100$/);
});

test("finished shorts can be used while the rest are still being made", async () => {
  await rm(path.join(folder, "storage"), { recursive: true, force: true });
  const batch = { state: "running", stage: "shorts", detail: { done: 1, total: 2, failed: 0, current: 2 }, pid: process.pid };
  const making = { state: "running", stage: "rendering", pid: process.pid };
  await makeVideo(7, { "status.json": done, "clips.json": clips, "viral-score.json": scores, "shorts-batch-status.json": batch, "final-2-status.json": making, ...made(1) });

  const { projects, job } = await getDashboard(now);
  assert.deepEqual(projects[0].shorts.map((short) => short.id), [1]);
  assert.deepEqual(job, { title: "Your video", percent: 88, step: 2, note: "Short 2 of 2" });
});
