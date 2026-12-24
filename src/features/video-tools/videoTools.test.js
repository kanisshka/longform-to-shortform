// Automatic tests for downloading the video tools, with fake downloads (no internet needed). Run them with:  node --test
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { gzipSync } from "node:zlib";
import { downloadTool, toolDownloads } from "./videoTools.js";

const sha256 = (data) => createHash("sha256").update(data).digest("hex");

// A fake `fetch` that answers from a list of address -> content.
const fakeFetch = (files) => async (url) => (url in files ? new Response(files[url]) : new Response("", { status: 404 }));

async function inTempFolder(work) {
  const folder = await mkdtemp(path.join(tmpdir(), "video-tools-"));
  try {
    await work(folder);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

test("every kind of computer we support gets FFmpeg, ffprobe and yt-dlp, each with a way to check it", () => {
  for (const computer of ["win32-x64", "win32-arm64", "darwin-x64", "darwin-arm64", "linux-x64", "linux-arm64"]) {
    const tools = toolDownloads(...computer.split("-"));
    assert.deepEqual(tools.map((tool) => tool.name), ["ffmpeg", "ffprobe", "yt-dlp"]);
    assert.match(tools[0].sha256, /^[0-9a-f]{64}$/, computer);
    assert.match(tools[1].sha256, /^[0-9a-f]{64}$/, computer);
    assert.ok(tools[2].checksumsUrl && tools[2].fileName, computer);
  }
  assert.throws(() => toolDownloads("sunos", "x64"), /no video tools/);
});

test("a gzipped download is checked, unpacked and saved", async () => {
  await inTempFolder(async (folder) => {
    const packed = gzipSync("the program");
    const tool = { name: "ffmpeg", url: "https://x/ffmpeg.gz", sha256: sha256(packed), gzipped: true };
    await downloadTool(tool, path.join(folder, "ffmpeg"), fakeFetch({ [tool.url]: packed }));
    assert.equal(await readFile(path.join(folder, "ffmpeg"), "utf8"), "the program");
    assert.deepEqual(await readdir(folder), ["ffmpeg"]); // no half-made file left behind
  });
});

test("yt-dlp is checked against the published list", async () => {
  await inTempFolder(async (folder) => {
    const tool = { name: "yt-dlp", url: "https://x/yt-dlp_linux", checksumsUrl: "https://x/SUMS", fileName: "yt-dlp_linux" };
    const sums = `${sha256("other")}  yt-dlp_linux_aarch64\n${sha256("the program")}  yt-dlp_linux\n`;
    await downloadTool(tool, path.join(folder, "yt-dlp"), fakeFetch({ [tool.url]: "the program", [tool.checksumsUrl]: sums }));
    assert.equal(await readFile(path.join(folder, "yt-dlp"), "utf8"), "the program");
  });
});

test("a download that does not match its checksum, or fails, leaves nothing behind", async () => {
  await inTempFolder(async (folder) => {
    const tool = { name: "ffmpeg", url: "https://x/ffmpeg", sha256: sha256("the real program"), gzipped: false };
    await assert.rejects(downloadTool(tool, path.join(folder, "ffmpeg"), fakeFetch({ [tool.url]: "something else" })), /checksum/);
    await assert.rejects(downloadTool(tool, path.join(folder, "ffmpeg"), fakeFetch({})), /failed \(404\)/);
    assert.deepEqual(await readdir(folder), []);
  });
});
