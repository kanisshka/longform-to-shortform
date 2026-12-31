import { execFile } from "node:child_process";
import { stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { getJobLimits } from "../plans/planLimits.js";
import { WATERMARK_FILE, withWatermark } from "../plans/watermark.js";
import { getJobFolder, readJobJson } from "../viral-clip-detection/jobStorage.js";
import { getClipFileName } from "../hook-overlay/cutClip.js";
import { makeVideo } from "../video-tools/makeVideo.js";
import { getReframePlanFileName } from "./detectFaces.js";

const execFileAsync = promisify(execFile);

const OUTPUT_WIDTH = 720;
const OUTPUT_HEIGHT = 1280;

export function getReframeVideoFileName(rank) {
  return `reframe-${rank}.mp4`;
}

/*
  AI Reframe, Step 3: cut the 9:16 window out of the clip, following the planned path.

  - The whole picture is first scaled up by the amount the window will be scaled up anyway, so that the window is
    exactly 720 x 1280 (the tall size of Shorts, Reels and TikTok). Then "crop" cuts the window out.
    Doing it in this order matters: "crop" can only move in whole pixels, and in the big picture one pixel is a
    fraction of a pixel of the original, so the window glides instead of jumping a few pixels at a time.
  - A small command file ("sendcmd") tells "crop" where the window is for every picture of the video (the path has
    30 positions a second), so FFmpeg moves it along the path while it renders.
    With no face to follow, the window just stays in the centre.
  - Where two people are in one picture (plan.splitSegments), two boxes are cut and put one above the other. There is one pair
    of "crop" filters for every box size, and a pair never changes its size: the app's FFmpeg freezes when a "crop" is resized
    while the video is being made. Command files only tell a pair where to look, so any number of swaps costs the same.
  - A free trial's video gets our logo here (features/plans/watermark.js), so everything made from it carries it.
  - The sound is copied as it is.
*/
export async function renderReframe(jobId, rank) {
  const plan = await readJobJson(jobId, getReframePlanFileName(rank));
  const jobFolder = getJobFolder(jobId);
  const clipFileName = getClipFileName(rank);
  const commandFileName = `reframe-${rank}.cmd`;
  const outputFileName = getReframeVideoFileName(rank);
  const [first, ...rest] = plan.keyframes;

  // The plan counts in pixels of the clip. The big picture is the clip scaled by the same amount as the window.
  const { width: clipWidth, height: clipHeight } = await readClipSize(path.join(jobFolder, clipFileName));
  const scaleX = OUTPUT_WIDTH / plan.crop.width;
  const scaleY = OUTPUT_HEIGHT / plan.crop.height;
  const bigWidth = Math.max(OUTPUT_WIDTH, Math.round(clipWidth * scaleX));
  const bigHeight = Math.max(OUTPUT_HEIGHT, Math.round(clipHeight * scaleY));
  const inBigPicture = ({ x, y }) => ({
    x: clamp(Math.round(x * scaleX), 0, bigWidth - OUTPUT_WIDTH),
    y: clamp(Math.round(y * scaleY), 0, bigHeight - OUTPUT_HEIGHT),
  });

  const fitSegments = plan.fitSegments ?? []; // plans made before this existed have none
  const wholeClipFit = plan.mode === "centered" && fitSegments.length > 0;
  const filters = [`scale=${bigWidth}:${bigHeight}:flags=lanczos`];
  if (rest.length > 0 && !wholeClipFit) {
    // One line per moment: "<seconds> crop@window x <left>, crop@window y <top>;"
    const commands = rest
      .map((key) => ({ t: key.t, ...inBigPicture(key) }))
      .map(({ t, x, y }) => `${t} crop@window x ${x}, crop@window y ${y};`)
      .join("\n");
    await writeFile(path.join(jobFolder, commandFileName), commands, "utf8");
    filters.push(`sendcmd=f=${commandFileName}`);
  }
  const start = inBigPicture(first);
  filters.push(`crop@window=w=${OUTPUT_WIDTH}:h=${OUTPUT_HEIGHT}:x=${start.x}:y=${start.y}`, "setsar=1");

  // The two boxes, cut from the clip itself (not the big picture): for every box size, one chain for the top one and one for
  // the bottom one. The size is set once, here; the commands move the box and never resize it (see above).
  const boxes = [];
  for (const [index, segments] of groupByBoxSize(plan.splitSegments ?? []).entries()) {
    const pair = { segments };
    for (const half of ["top", "bottom"]) {
      const name = `crop@${half}${index}`;
      const commands = segments
        .map((segment) => {
          const { x, y } = segment[half].box;
          return `${Math.max(0, segment.start - 0.001).toFixed(3)} ${name} x ${x}, ${name} y ${y};`;
        })
        .join("\n");
      const fileName = `reframe-${rank}-${half}-${index}.cmd`;
      await writeFile(path.join(jobFolder, fileName), commands, "utf8");
      const { width, height, x, y } = segments[0][half].box;
      pair[half] = [`sendcmd=f=${fileName}`, `${name}=w=${width}:h=${height}:x=${x}:y=${y}`, `scale=${OUTPUT_WIDTH}:${OUTPUT_HEIGHT / 2}:flags=lanczos`, "setsar=1"];
    }
    boxes.push(pair);
  }

  const { watermark } = await getJobLimits(jobId);
  let graph = fitSegments.length > 0 || boxes.length > 0 ? buildFilterGraph({ trackedFilters: filters, fitSegments, wholeClipFit, boxes }) : null;
  if (watermark) graph = withWatermark(graph ?? `[0:v]${filters.join(",")}[out]`);

  try {
    // Run inside the job folder, so the file names need no folder path (and no drive letter, which FFmpeg filters dislike).
    await makeVideo(
      [
        "-v", "error",
        "-y",
        "-i", clipFileName,
        ...(watermark ? ["-i", WATERMARK_FILE] : []),
        ...(graph ? ["-filter_complex", graph, "-map", watermark ? "[marked]" : "[out]", "-map", "0:a?"] : ["-vf", filters.join(",")]),
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p",
        "-c:a", "copy",
        "-movflags", "+faststart",
      ],
      outputFileName,
      { cwd: jobFolder },
    );
  } catch (error) {
    if (error.code === "ENOENT") {
      throw new Error("ffmpeg was not found. Check that FFmpeg is installed and on the PATH.");
    }
    throw new Error("The vertical video could not be made.", { cause: error });
  }

  const { size } = await stat(path.join(jobFolder, outputFileName));
  return { videoFileName: outputFileName, sizeBytes: size };
}

/*
  The filter graph when some stretches have no speaker (a slide, a screen recording): the tracked crop is drawn for the whole clip, and
  over the stretches without a face the whole picture is laid, fitted in the tall frame on a blurred, enlarged copy of itself.
  With no face to follow at all (wholeClipFit) only the fitted picture is made.
  Over the stretches with two people, two boxes are stacked and laid on top of all that. `boxes` has one entry for every box
  size: { top, bottom } are the filters of its two boxes, and `segments` the stretches in which that pair is shown.
*/
export function buildFilterGraph({ trackedFilters, fitSegments, wholeClipFit = false, boxes = [] }) {
  // The whole picture, fitted in the tall frame over a blurred copy that fills it. Reads [bg] and [front], writes [name].
  const fit = (name) =>
    [
      `[bg]scale=${OUTPUT_WIDTH}:${OUTPUT_HEIGHT}:force_original_aspect_ratio=increase,crop=${OUTPUT_WIDTH}:${OUTPUT_HEIGHT},boxblur=24:2[back]`,
      `[front]scale=${OUTPUT_WIDTH}:-2:flags=lanczos[small]`,
      `[back][small]overlay=(W-w)/2:(H-h)/2[${name}]`,
    ].join(";");

  // From the first picture of the stretch up to, not including, the first picture after it. The thousandth covers rounding of the times.
  const just = (time) => Math.max(0, time - 0.001).toFixed(3);
  const during = (segments) => segments.map(({ start, end }) => `gte(t,${just(start)})*lt(t,${just(end)})`).join("+");

  // The layers, from the bottom up: the followed crop (or the whole picture), the whole-picture stretches, the two boxes.
  const branches = [];
  const chains = [];
  let layer = "fit";
  if (wholeClipFit) {
    branches.push("bg", "front");
    chains.push(fit("fit"));
  } else {
    branches.push("a");
    chains.push(`[a]${trackedFilters.join(",")}[track]`);
    layer = "track";
    if (fitSegments.length > 0) {
      branches.push("bg", "front");
      chains.push(fit("fit"));
      layer = "fitted";
      chains.push(`[track][fit]overlay=enable='${during(fitSegments)}'[fitted]`);
    }
  }
  boxes.forEach(({ segments, top, bottom }, index) => {
    branches.push(`t${index}`, `b${index}`);
    chains.push(`[t${index}]${top.join(",")}[upper${index}]`, `[b${index}]${bottom.join(",")}[lower${index}]`, `[upper${index}][lower${index}]vstack[two${index}]`);
    chains.push(`[${layer}][two${index}]overlay=enable='${during(segments)}'[boxed${index}]`);
    layer = `boxed${index}`;
  });
  const source = branches.length > 1 ? `[0:v]split=${branches.length}${branches.map((name) => `[${name}]`).join("")}` : `[0:v]null[${branches[0]}]`;
  return [source, ...chains, `[${layer}]setsar=1,format=yuv420p[out]`].join(";");
}

// The stretches with two boxes, put together by the size of those boxes: [[stretches of one size], [of another size], ...].
function groupByBoxSize(splitSegments) {
  const groups = new Map();
  for (const segment of splitSegments) {
    const size = [segment.top.box, segment.bottom.box].map(({ width, height }) => `${width}x${height}`).join(" ");
    if (!groups.has(size)) groups.set(size, []);
    groups.get(size).push(segment);
  }
  return [...groups.values()];
}

const clamp = (value, low, high) => Math.min(Math.max(value, low), high);

export async function readClipSize(clipPath) {
  const { stdout } = await execFileAsync("ffprobe", [
    "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", clipPath,
  ]).catch((error) => {
    throw new Error("The clip could not be read as a video.", { cause: error });
  });
  const [width, height] = stdout.trim().split(",").map(Number);
  if (!(width > 0 && height > 0)) throw new Error("The clip could not be read as a video.");
  return { width, height };
}
