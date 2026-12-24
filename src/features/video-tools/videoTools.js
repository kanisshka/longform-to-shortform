import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { access, chmod, mkdir, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { promisify } from "node:util";
import { createGunzip } from "node:zlib";

/*
  The video tools the app runs: FFmpeg, ffprobe and yt-dlp. Nobody has to install them. The app downloads its own copies into
  storage/tools the first time it starts, so every computer runs the same ones.

  - FFmpeg and ffprobe: one fixed version, the ready-made builds published by the ffmpeg-static project on GitHub.
  - yt-dlp: the newest version, because YouTube changes often and an old copy stops working. It updates itself once a day.

  Every download is compared with its published checksum (SHA-256) before it is used, then started once to see that it runs.
  Our folder is put first on PATH, so spawn("ffmpeg") anywhere in the app runs our copy.
*/
export const TOOLS_FOLDER = path.join(process.cwd(), "storage", "tools");

const FFMPEG_URL = "https://github.com/eugeneware/ffmpeg-static/releases/download/b6.1.1";
// The SHA-256 GitHub publishes for each file of that release.
const FFMPEG_SHA256 = {
  "ffmpeg-darwin-arm64": "8923876afa8db5585022d7860ec7e589af192f441c56793971276d450ed3bbfa",
  "ffmpeg-darwin-x64": "929b375c1182d956c51f7ac25e0b2b0411fb01f6f407aa15c9758efeb4242106",
  "ffmpeg-linux-arm64": "754a678672298bc68156adff58aa7385a592c2b30b1d0ae8750c45c915c4bac0",
  "ffmpeg-linux-x64": "bfe8a8fc511530457b528c48d77b5737527b504a3797a9bc4866aeca69c2dffa",
  "ffmpeg-win32-x64": "8883a3dffbd0a16cf4ef95206ea05283f78908dbfb118f73c83f4951dcc06d77",
  "ffprobe-darwin-arm64": "d986a8ec7b030899fe66a8a288ed809a3543338705a3ce178cfb85869c5d80be",
  "ffprobe-darwin-x64": "d4da574d6e2e197bd259b47d69cf262df9e312af24ad960444f6d806d3d4c186",
  "ffprobe-linux-arm64": "2ab6aba60ee84412dff9188720703376cb4e7aaf7e0b5e43aa8249f2acae5bf8",
  "ffprobe-linux-x64": "25d9b6ccb05e3d9de9e04e31e2506d8dd7f9f0418981965ac6df12e8d3afd067",
  "ffprobe-win32-x64": "f309e6223ad89d2fe54bccd420a7709b66fd27540674e92309578ed491a43c8d",
};

const YTDLP_URL = "https://github.com/yt-dlp/yt-dlp/releases/latest/download";
// yt-dlp's file for each kind of computer. These need no Python: everything is inside the file.
const YTDLP_FILES = {
  "win32-x64": "yt-dlp.exe",
  "win32-arm64": "yt-dlp_arm64.exe",
  "darwin-x64": "yt-dlp_macos",
  "darwin-arm64": "yt-dlp_macos",
  "linux-x64": "yt-dlp_linux",
  "linux-arm64": "yt-dlp_linux_aarch64",
};

const DOWNLOAD_TIMEOUT_MS = 10 * 60 * 1000;
const UPDATE_EVERY_MS = 24 * 60 * 60 * 1000;
const UPDATE_STAMP = path.join(TOOLS_FOLDER, "yt-dlp-checked.txt"); // its date is when we last looked for a newer yt-dlp

const run = promisify(execFile);

export const toolPath = (name) => path.join(TOOLS_FOLDER, process.platform === "win32" ? `${name}.exe` : name);

// What has to be downloaded for one kind of computer.
export function toolDownloads(platform = process.platform, arch = process.arch) {
  const computer = `${platform}-${arch}`;
  const ytDlpFile = YTDLP_FILES[computer];
  if (!ytDlpFile) throw new Error(`There are no video tools for this kind of computer (${computer}).`);
  // There is no FFmpeg build for Windows on ARM; Windows runs the x64 one there.
  const build = computer === "win32-arm64" ? "win32-x64" : computer;
  const ffmpegTool = (name) => ({ name, url: `${FFMPEG_URL}/${name}-${build}.gz`, sha256: FFMPEG_SHA256[`${name}-${build}`], gzipped: true, versionFlag: "-version" });
  return [
    ffmpegTool("ffmpeg"),
    ffmpegTool("ffprobe"),
    { name: "yt-dlp", url: `${YTDLP_URL}/${ytDlpFile}`, checksumsUrl: `${YTDLP_URL}/SHA2-256SUMS`, fileName: ytDlpFile, gzipped: false, versionFlag: "--version" },
  ];
}

// yt-dlp publishes one list for its newest release, with a "<sha256>  <file name>" line for each file.
async function publishedSha256(tool, fetchFile) {
  const response = await fetchFile(tool.checksumsUrl, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`Could not get the checksum of ${tool.name} (${response.status}).`);
  const line = (await response.text()).split("\n").map((text) => text.trim().split(/\s+/)).find((parts) => parts[1] === tool.fileName);
  if (!line) throw new Error(`No checksum is published for ${tool.fileName}.`);
  return line[0];
}

// Downloads one tool to `target`. Nothing appears at `target` unless the whole file arrived and its checksum matches.
export async function downloadTool(tool, target, fetchFile = fetch) {
  const expected = tool.sha256 ?? (await publishedSha256(tool, fetchFile));
  const response = await fetchFile(tool.url, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Downloading ${tool.name} failed (${response.status}).`);

  const partial = `${target}.${process.pid}.part`;
  const hash = createHash("sha256");
  async function* addToChecksum(chunks) {
    for await (const chunk of chunks) {
      hash.update(chunk);
      yield chunk;
    }
  }
  try {
    await pipeline(Readable.fromWeb(response.body), addToChecksum, ...(tool.gzipped ? [createGunzip()] : []), createWriteStream(partial));
    if (hash.digest("hex") !== expected) throw new Error(`The downloaded ${tool.name} does not match its checksum, so it was not used.`);
    await chmod(partial, 0o755);
    await rename(partial, target);
  } finally {
    await rm(partial, { force: true });
  }
}

function putToolsFirstOnPath() {
  const folders = (process.env.PATH ?? "").split(path.delimiter);
  if (folders[0] !== TOOLS_FOLDER) process.env.PATH = [TOOLS_FOLDER, ...folders].join(path.delimiter);
}

async function setUp() {
  await mkdir(TOOLS_FOLDER, { recursive: true });
  putToolsFirstOnPath();
  for (const tool of toolDownloads()) {
    const target = toolPath(tool.name);
    if (await access(target).then(() => true, () => false)) continue;
    console.log(`Getting ${tool.name} (only the first time)...`);
    await downloadTool(tool, target);
    // Start it once: a file that does not run on this computer must not be kept.
    await run(target, [tool.versionFlag], { timeout: 120_000 }).catch(async (error) => {
      await rm(target, { force: true });
      throw error;
    });
    if (tool.name === "yt-dlp") await writeFile(UPDATE_STAMP, new Date().toISOString());
    console.log(`${tool.name} is ready.`);
  }
}

// Downloads whatever is missing. Calling it again while it is working waits for the same work, so nothing is downloaded twice.
let settingUp = null;
export function prepareVideoTools() {
  settingUp ??= setUp().finally(() => (settingUp = null));
  return settingUp;
}

async function update() {
  const lastLooked = await stat(UPDATE_STAMP).then((info) => info.mtimeMs, () => 0);
  if (Date.now() - lastLooked < UPDATE_EVERY_MS) return;
  await writeFile(UPDATE_STAMP, new Date().toISOString());
  // "-U" makes yt-dlp replace itself with the newest version. Without internet the old copy is simply kept.
  await run(toolPath("yt-dlp"), ["-U"], { timeout: 120_000 }).catch((error) => console.warn("Could not look for a newer yt-dlp:", error.message));
}

// Looks for a newer yt-dlp if the last look was more than a day ago.
let updating = null;
export function keepYtDlpCurrent() {
  updating ??= update().finally(() => (updating = null));
  return updating;
}
