// Automatic tests for downloading a video from a link, with a fake yt-dlp (no internet needed). Run them with:  node --test
import assert from "node:assert/strict";
import { access, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { getJobFolder, readJobJson } from "../viral-clip-detection/jobStorage.js";
import { cookieArgs, downloadVideoLink, explainFailure, LinkError } from "./downloadVideoLink.js";

const LINK = "https://youtu.be/Dg3yC82J7To?si=abc";
const exists = (folder) => access(folder).then(() => true, () => false);

// A fake yt-dlp. It records every call; "look up" calls get `info`, and "download" calls write a video file.
function fakeYtDlp(info, { failDownloadWith } = {}) {
  const calls = [];
  const fake = { calls, folder: null };
  const run = async (args) => {
    calls.push(args);
    if (args.includes("--dump-single-json")) return JSON.stringify(info);
    if (failDownloadWith) throw failDownloadWith;
    const template = args[args.indexOf("-o") + 1];
    fake.folder = path.dirname(template); // so a test can check the folder is gone afterwards
    await writeFile(template.replace("%(ext)s", "mp4"), "pretend video");
    return "";
  };
  fake.run = run;
  return fake;
}

test("downloads the video into a new job folder, with a job.json like an upload's", async () => {
  const fake = fakeYtDlp({ title: 'Why "this" works: a/b', duration: 300 });
  const jobId = await downloadVideoLink(LINK, { runYtDlp: fake.run });
  try {
    await checkDownloadedJob(jobId, fake);
  } finally {
    await rm(getJobFolder(jobId), { recursive: true, force: true }); // the test cleans up after itself
  }
});

async function checkDownloadedJob(jobId, fake) {
  const job = await readJobJson(jobId, "job.json");
  assert.equal(job.jobId, jobId);
  assert.equal(job.videoFileName, "video.mp4");
  assert.equal(job.originalFileName, "Why this works a b.mp4"); // unsafe characters are gone
  assert.equal(job.sizeBytes, 13);
  assert.equal(job.sourceUrl, "https://www.youtube.com/watch?v=Dg3yC82J7To");
  assert.deepEqual(await readdir(getJobFolder(jobId)), ["job.json", "video.mp4"]);

  // The link is passed after "--" as one argument, and only the cleaned-up link is used.
  for (const args of fake.calls) {
    assert.equal(args.at(-2), "--");
    assert.equal(args.at(-1), "https://www.youtube.com/watch?v=Dg3yC82J7To");
    assert.ok(args.includes("--no-playlist"));
  }
}

test("refuses a bad link, a live stream and a video over 2 hours, without downloading or leaving a folder", async () => {
  const badLink = fakeYtDlp({});
  await assert.rejects(downloadVideoLink("https://vimeo.com/1", { runYtDlp: badLink.run }), LinkError);
  assert.equal(badLink.calls.length, 0); // not even looked up

  const live = fakeYtDlp({ title: "x", is_live: true });
  await assert.rejects(downloadVideoLink(LINK, { runYtDlp: live.run }), /live stream/);

  const long = fakeYtDlp({ title: "x", duration: 2 * 60 * 60 + 1 });
  await assert.rejects(downloadVideoLink(LINK, { runYtDlp: long.run }), /longer than 2 hours/);

  for (const fake of [live, long]) assert.equal(fake.calls.length, 1); // only the look-up ran
  assert.equal(long.folder, null); // no job folder was even made
});

test("a failed download deletes the half-made job folder and explains why", async () => {
  const failure = Object.assign(new Error("failed"), { stderr: "ERROR: [youtube] abc: Private video. Sign in if you've been granted access" });
  const fake = fakeYtDlp({ title: "x", duration: 10 }, { failDownloadWith: failure });

  await assert.rejects(downloadVideoLink(LINK, { runYtDlp: fake.run }), /This video is private/);
  assert.equal(await exists(fake.folder), false);
});

test("a download that leaves no video file is an error, not an empty job", async () => {
  let folder;
  const run = async (args) => {
    if (args.includes("--dump-single-json")) return JSON.stringify({ title: "x", duration: 10 });
    folder = path.dirname(args[args.indexOf("-o") + 1]);
    return "";
  };
  await assert.rejects(downloadVideoLink(LINK, { runYtDlp: run }), /could not be downloaded/);
  assert.equal(await exists(folder), false);
});

test("explainFailure gives a plain message for each usual problem", () => {
  const say = (error) => {
    try {
      explainFailure(error);
    } catch (thrown) {
      return thrown.message;
    }
  };
  assert.match(say(Object.assign(new Error(), { code: "ENOENT" })), /isn't available right now\. Please upload/);
  assert.match(say(Object.assign(new Error(), { killed: true, signal: "SIGTERM" })), /took too long/);
  assert.match(say({ stderr: "ERROR: Video unavailable" }), /unavailable/);
  assert.match(say({ stderr: "ERROR: [youtube] aaaaaaaaaaa: This video is unavailable" }), /unavailable. It may have been removed/);
  assert.match(say({ stderr: "Sign in to confirm you're not a bot" }), /upload the video file/);
  assert.match(say({ stderr: "ERROR: Sign in to confirm your age" }), /age-restricted/);
  assert.match(say({ stderr: "ERROR: Unable to download webpage: getaddrinfo failed" }), /connection to YouTube/);
  assert.match(say({ stderr: "something odd" }), /could not be downloaded/);
});

test("tells the caller how far the download is, once per new percentage", async () => {
  const percents = [];
  const run = async (args, timeoutMs, onLine) => {
    if (args.includes("--dump-single-json")) return JSON.stringify({ title: "x", duration: 60, filesize: 1000 });
    for (const line of ["[download] starting", "PROGRESS 100 1000 NA", "PROGRESS 100 1000 NA", "PROGRESS 500 1000 NA", "PROGRESS 1000 1000 NA"]) onLine(line);
    const template = args[args.indexOf("-o") + 1];
    await writeFile(template.replace("%(ext)s", "mp4"), "pretend video");
    return "";
  };
  const jobId = await downloadVideoLink(LINK, { runYtDlp: run, onProgress: (percent) => percents.push(percent) });
  await rm(getJobFolder(jobId), { recursive: true, force: true });
  assert.deepEqual(percents, [10, 50, 99]); // the repeated 10 is only reported once
});

test("cookie settings: none by default, a known browser or a file when set, and nothing odd is passed on", () => {
  assert.deepEqual(cookieArgs({}), []);
  assert.deepEqual(cookieArgs({ YTDLP_COOKIES_FROM_BROWSER: "Firefox" }), ["--cookies-from-browser", "firefox"]);
  assert.deepEqual(cookieArgs({ YTDLP_COOKIES_FROM_BROWSER: "firefox --exec calc" }), []);
  assert.deepEqual(cookieArgs({ YTDLP_COOKIES_FILE: "C:/cookies.txt" }), ["--cookies", "C:/cookies.txt"]);
});
