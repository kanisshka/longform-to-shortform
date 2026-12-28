import { execFile, spawn } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { getJobFolder, readJobJson, readJobJsonIfExists, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { getClipFileName, getCutsFileName } from "../hook-overlay/cutClip.js";
import { remapWordsToTightClip } from "../hook-overlay/tightenClip.js";
import { planCameraPath } from "./cameraPath.js";
import { findFaces, MODEL_SIZE } from "./faceModel.js";
import { markFilmScenes, stripShare, usualStrip } from "./filmScenes.js";
import { measureMouths } from "./mouthMovement.js";
import { findAnchors, isAtAnchor } from "./speakerAnchor.js";
import { findBlackBars, findPairStretches, findTurns, planBoxes, subtractStretches } from "./twoPeople.js";

const execFileAsync = promisify(execFile);

const PICTURES_PER_SECOND = 3;
const ANCHOR_SECONDS_BETWEEN = 15; // for finding the speaker's place, one picture every 15 seconds of the whole video...
const ANCHOR_MAX_PICTURES = 240; // ...and never more than this many, however long the video is
const ANCHOR_FILE = "speaker-anchor.json";
const FRAME_BYTES = MODEL_SIZE * MODEL_SIZE * 3;
const STILL = 0.3; // a "face" whose mouth changes less than this (of 255) is a photo, not a person
const CLOSE_UP_SHARE = 0.2; // a face at least this share of the picture's height is a close-up
const CLOSE_UP_STILL = 1.5; // a close-up changing less than this is a photo (a slowly zooming photo measures about 0.5, people 4 and up)

export function getReframePlanFileName(rank) {
  return `reframe-${rank}.json`;
}

/*
  AI Reframe, Step 2: find the speaker in the clip and plan the camera.

  1. FFmpeg takes 3 pictures per second from the clip, each fitted into a 640 x 640 square (black bars fill the rest).
  2. The face model finds the faces in each picture. When there are several, the largest one wins,
     unless another face is close to where the speaker was just before and almost as large
     (so the camera doesn't jump between two people who are about the same size).
     The speaker is looked for where a face keeps turning up in the whole video (see speakerAnchor.js), so a photo on a slide is not
     mistaken for the speaker. With nobody there, a big close-up face counts too, as long as it moves (a talk show's close-ups are
     bigger than usual and somewhere else).
  3. cameraPath.js turns the faces into a smooth path for the 9:16 window.
  4. Where there are two people in one picture, the screen is split into two boxes instead, the speaker on top
     (twoPeople.js and mouthMovement.js).
  5. A movie trailer played inside the video is shown whole, nobody in it is followed (filmScenes.js).
  The plan is saved as reframe-<rank>.json.
*/
export async function detectFaces(jobId, rank) {
  const clipPath = path.join(getJobFolder(jobId), getClipFileName(rank));
  const { width: sourceWidth, height: sourceHeight, seconds } = await readClipInfo(clipPath);

  // The picture was shrunk to fit the square. These turn a position in the square back into the video's pixels.
  const area = fitInSquare(sourceWidth, sourceHeight);
  const { scale, x: padX, y: padY } = area;

  const { anchors, usualStrip: usual } = await lookAtWholeVideo(jobId, sourceWidth, sourceHeight);
  const changes = await findChanges(clipPath);
  const samples = [];
  let previous = null; // where the speaker was in the last picture
  await readPictures(clipPath, async (bgr, index) => {
    const toSource = (point) => ({ x: (point.x - padX) / scale, y: (point.y - padY) / scale });
    const faces = (await findFaces(bgr)).map((box) => ({
      cx: (box.x + box.width / 2 - padX) / scale,
      cy: (box.y + box.height / 2 - padY) / scale,
      height: box.height / scale,
      width: box.width / scale,
      eyes: toSource(box.eyes),
      mouth: toSource(box.mouth),
    }));
    const { face, closeUp } = pickSpeaker(faces, { anchors, previous, sourceWidth, sourceHeight });
    if (face && !closeUp) previous = face; // a close-up does not change who is picked in the next wide shot
    const bars = findBlackBars(bgr, MODEL_SIZE, area);
    samples.push({
      t: index / PICTURES_PER_SECOND,
      face,
      closeUp,
      faces,
      bars: { top: bars.top / scale, bottom: bars.bottom / scale, left: bars.left / scale, right: bars.right / scale },
    });
  });
  if (samples.length === 0) throw new Error("No pictures could be taken from the clip.");
  // Where a movie trailer starts and ends, the framing changes as it does on a camera cut.
  const filmEdges = markFilmScenes(samples, { usual, changes, sourceHeight });
  const cameraCuts = changes.filter(({ score }) => score >= CUT_SCORE).map(({ t }) => t);
  const cuts = [...new Set([...cameraCuts, ...filmEdges])].sort((a, b) => a - b);
  await dropPhotos(clipPath, samples, { cuts, sourceWidth, sourceHeight });

  const cameraPath = planCameraPath({ samples, sourceWidth, sourceHeight, clipSeconds: seconds, cuts });
  const endTime = Math.max(seconds, samples.at(-1).t);
  const twoBoxes = await planTwoBoxes(jobId, rank, clipPath, { samples, cuts, endTime, sourceWidth, sourceHeight });
  const plan = {
    ...cameraPath,
    splitSegments: twoBoxes.splitSegments,
    // Two boxes replace the followed or whole picture; where the two cannot be boxed, the whole picture is shown.
    fitSegments: [...subtractStretches(cameraPath.fitSegments, [...twoBoxes.splitSegments, ...twoBoxes.whole]), ...twoBoxes.whole]
      .sort((a, b) => a.start - b.start),
    sourceWidth,
    sourceHeight,
    picturesChecked: samples.length,
    cuts,
    speakerPlaces: anchors, // where the speaker was found in the whole video (null = no fixed place, so the biggest face was used)
    // What the model saw in each picture, kept so a strange camera movement can be explained.
    samples: samples.map(({ t, face }) => ({ t: Math.round(t * 100) / 100, face: face && { cx: Math.round(face.cx), cy: Math.round(face.cy), height: Math.round(face.height) } })),
  };
  await writeJobJson(jobId, getReframePlanFileName(rank), plan);
  return plan;
}

/*
  The stretches with two people in one picture. Returns { splitSegments: [{ start, end, speaker, top, bottom }], whole: [{ start, end }] },
  `top` and `bottom` being { box, face } (see planBoxes in twoPeople.js), and `whole` the stretches that have two people who
  cannot be boxed.
*/
async function planTwoBoxes(jobId, rank, clipPath, { samples, cuts, endTime, sourceWidth, sourceHeight }) {
  const splitSegments = [];
  const whole = [];
  const stretches = findPairStretches({ samples, cuts, endTime, sourceWidth, sourceHeight });
  if (stretches.length === 0) return { splitSegments, whole };

  // When words are said, on the clip's own timeline. Without word times, every moment counts as speech.
  const transcript = await readJobJsonIfExists(jobId, "transcript.json");
  const kept = await readJobJsonIfExists(jobId, getCutsFileName(rank));
  const words = transcript?.words?.length && kept?.keep ? remapWordsToTightClip(transcript.words, kept.keep) : null;

  for (const { start, end, pictures } of stretches) {
    const boxes = planBoxes(pictures, sourceWidth, sourceHeight);
    if (!boxes) {
      whole.push({ start, end });
      continue;
    }
    const frames = await measureMouths(clipPath, { start, end, pictures, sourceWidth, sourceHeight });
    const still = (key) => frames.length > 0 && frames.reduce((sum, frame) => sum + frame[key], 0) / frames.length < STILL;
    if (still("leftChange") || still("rightChange")) continue; // a photo on a slide, not a second person

    const spoken = frames.map((frame) => ({ ...frame, speaking: !words || words.some((word) => frame.t >= word.start && frame.t <= word.end) }));
    for (const turn of findTurns(spoken, { start, end })) {
      const [top, bottom] = turn.speaker === "left" ? [boxes.left, boxes.right] : [boxes.right, boxes.left];
      splitSegments.push({ start: turn.start, end: turn.end, speaker: turn.speaker, top, bottom });
    }
  }
  return { splitSegments, whole };
}

/*
  What only the whole video can tell: where the real speaker sits (see speakerAnchor.js; a list of places { cx, cy, height,
  support }, or null) and which black strips the video always has (see filmScenes.js). Worked out once per video and saved, so
  every clip of the video uses the same answer.
*/
async function lookAtWholeVideo(jobId, sourceWidth, sourceHeight) {
  const saved = await readJobJsonIfExists(jobId, ANCHOR_FILE);
  if (saved?.usualStrip !== undefined) return saved; // a file saved before strips were looked at is made again

  const job = await readJobJson(jobId, "job.json");
  const videoPath = path.join(getJobFolder(jobId), job.videoFileName);
  const { seconds } = await readClipInfo(videoPath);
  const perSecond = Math.max(Math.min(1 / ANCHOR_SECONDS_BETWEEN, ANCHOR_MAX_PICTURES / seconds), 1 / 3600);

  const area = fitInSquare(sourceWidth, sourceHeight);
  const { scale, x: padX, y: padY } = area;
  const pictures = [];
  const strips = [];
  await readPictures(videoPath, async (bgr) => {
    strips.push(stripShare(findBlackBars(bgr, MODEL_SIZE, area), area.height));
    const faces = await findFaces(bgr);
    pictures.push(
      faces.map((box) => ({ cx: (box.x + box.width / 2 - padX) / scale, cy: (box.y + box.height / 2 - padY) / scale, height: box.height / scale })),
    );
  }, perSecond);

  const found = { anchors: findAnchors(pictures, sourceWidth), usualStrip: usualStrip(strips), picturesChecked: pictures.length };
  await writeJobJson(jobId, ANCHOR_FILE, found);
  return found;
}

// Where a picture lands when it is shrunk into the model's square (`scale` is how much it was shrunk).
function fitInSquare(width, height) {
  const scale = Math.min(MODEL_SIZE / width, MODEL_SIZE / height);
  return { scale, x: (MODEL_SIZE - width * scale) / 2, y: (MODEL_SIZE - height * scale) / 2, width: width * scale, height: height * scale };
}

const CUT_SCORE = 10; // FFmpeg's "how different is this picture from the last one" (0 to 100) from which a new camera shot starts
const CHANGE_SCORE = 4; // a smaller change: not enough for a new shot, enough to tell to the exact picture where a trailer begins

// Where the picture changes, to the exact picture: [{ t (seconds), score }]. A score of CUT_SCORE or more is a camera cut.
export async function findChanges(clipPath) {
  const { stderr } = await execFileAsync(
    "ffmpeg",
    ["-hide_banner", "-nostats", "-i", clipPath, "-an", "-vf", `scale=320:-2,scdet=threshold=${CHANGE_SCORE}`, "-f", "null", "-"],
    { maxBuffer: 10_000_000 },
  );
  return [...stderr.matchAll(/lavfi\.scd\.score:\s*([0-9.]+),\s*lavfi\.scd\.time:\s*([0-9.]+)/g)]
    .map(([, score, t]) => ({ t: Number(t), score: Number(score) }));
}

/*
  Which face in one picture is the speaker: { face, closeUp }. With a known speaker place only faces there count. With nobody
  there, a close-up counts too (closeUp: true), to be checked afterwards that it is not a photo (see dropPhotos). A picture with
  neither (a full-screen slide) has no speaker.
*/
export function pickSpeaker(faces, { anchors, previous, sourceWidth, sourceHeight }) {
  if (!anchors) return { face: chooseSpeaker(faces, previous), closeUp: false };
  const atPlace = faces.filter((face) => isAtAnchor(face, anchors, sourceWidth));
  if (atPlace.length > 0) return { face: chooseSpeaker(atPlace, previous), closeUp: false };
  const face = chooseSpeaker(faces.filter((face) => face.height >= CLOSE_UP_SHARE * sourceHeight), previous);
  return { face, closeUp: face !== null };
}

/*
  A close-up away from the usual places is only the speaker if it moves: a photo on a slide keeps still. The close-ups that follow
  one another inside one camera shot are measured together; those of a still one lose their face (sample.face = null).
*/
export async function dropPhotos(clipPath, samples, { cuts, sourceWidth, sourceHeight }, measure = measureMouths) {
  const runs = [];
  let run = null; // the close-ups we are in the middle of
  let before = null; // the time of the picture before
  for (const sample of samples) {
    const newShot = before !== null && cuts.some((cut) => cut > before && cut <= sample.t);
    before = sample.t;
    if (!sample.closeUp) run = null;
    else if (!run || newShot) runs.push((run = [sample]));
    else run.push(sample);
  }

  for (const close of runs) {
    const pictures = close.map(({ t, face }) => ({ t, pair: [face, face] })); // the measuring takes two faces; here both are this one
    const end = close.at(-1).t + 1 / PICTURES_PER_SECOND;
    const frames = await measure(clipPath, { start: close[0].t, end, pictures, sourceWidth, sourceHeight });
    if (frames.length === 0) continue; // nothing to judge by (the very end of the clip)
    if (frames.reduce((sum, frame) => sum + frame.leftChange, 0) / frames.length >= CLOSE_UP_STILL) continue;
    for (const sample of close) sample.face = null;
  }
}

// The largest face, but a face near the previous speaker that is at least 70% as large wins over a bigger one far away.
export function chooseSpeaker(faces, previous) {
  if (faces.length === 0) return null;
  const largest = faces.reduce((best, face) => (face.height > best.height ? face : best));
  if (!previous) return largest;

  const nearPrevious = faces
    .filter((face) => face.height >= 0.7 * largest.height)
    .sort((a, b) => Math.hypot(a.cx - previous.cx, a.cy - previous.cy) - Math.hypot(b.cx - previous.cx, b.cy - previous.cy))[0];
  return nearPrevious ?? largest;
}

async function readClipInfo(clipPath) {
  try {
    const { stdout } = await execFileAsync("ffprobe", [
      "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration", "-of", "json", clipPath,
    ]);
    const info = JSON.parse(stdout);
    const { width, height } = info.streams[0];
    return { width, height, seconds: Number(info.format.duration) };
  } catch (error) {
    throw new Error("The clip could not be read as a video.", { cause: error });
  }
}

// Hands the pictures to `onPicture(bgr, index)` one at a time, as FFmpeg makes them.
// They are never all in memory together: FFmpeg waits while we are busy with one.
// `choose` is the FFmpeg filter that picks the pictures, or how many to take per second. Each is shrunk into the model's square.
export async function readPictures(clipPath, onPicture, choose = PICTURES_PER_SECOND) {
  // "round=up": picture number i is what is on screen at i/3 seconds, not a moment later, so it falls in the right camera shot.
  const picking = typeof choose === "number" ? `fps=${choose}:round=up` : choose;
  const ffmpeg = spawn(
    "ffmpeg",
    [
      "-v", "error",
      "-i", clipPath,
      "-vf", `${picking},scale=${MODEL_SIZE}:${MODEL_SIZE}:force_original_aspect_ratio=decrease,pad=${MODEL_SIZE}:${MODEL_SIZE}:(ow-iw)/2:(oh-ih)/2:black`,
      "-fps_mode", "passthrough", // only the chosen pictures, none doubled to keep a steady rate
      "-f", "rawvideo", "-pix_fmt", "bgr24",
      "pipe:1",
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
  let errorText = "";
  ffmpeg.stderr.on("data", (chunk) => (errorText += chunk));
  const finished = new Promise((resolve, reject) => {
    ffmpeg.on("error", (error) =>
      reject(error.code === "ENOENT" ? new Error("ffmpeg was not found. Check that FFmpeg is installed and on the PATH.") : error),
    );
    ffmpeg.on("close", (code) => (code === 0 ? resolve() : reject(new Error("Pictures could not be taken from the clip.", { cause: new Error(errorText) }))));
  });
  finished.catch(() => {}); // reported below, once the pictures have been read

  let pending = Buffer.alloc(0);
  let index = 0;
  try {
    for await (const chunk of ffmpeg.stdout) {
      pending = Buffer.concat([pending, chunk]);
      while (pending.length >= FRAME_BYTES) {
        await onPicture(pending.subarray(0, FRAME_BYTES), index++);
        pending = pending.subarray(FRAME_BYTES);
      }
    }
  } catch (error) {
    ffmpeg.kill();
    throw error;
  }
  await finished;
}
