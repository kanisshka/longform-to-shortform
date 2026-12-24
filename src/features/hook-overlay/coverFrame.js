/*
  Which moment of a short makes the best cover page. No AI picture is made: one of the video's own pictures is chosen.
  About 30 pictures from all through the short are compared, and the one is taken that
    - has nothing extra on it: no pop-up graphic, banner, words, slide or fade (they change parts of the picture that are normally
      still, or add flat patches of bright or strong colour, or white next to black, which camera pictures rarely have),
    - has open eyes (see eyeModel.js),
    - is sharp,
    - has a clear face looking towards the camera,
    - and leaves the most room for big text above or below that face.
*/
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readPictures } from "../reframe/detectFaces.js";
import { eyesOpen } from "../reframe/eyeModel.js";
import { findFaces, MODEL_SIZE } from "../reframe/faceModel.js";
import { freeBands, tallest } from "./coverPlacement.js";

const execFileAsync = promisify(execFile);

const PICTURES = 32;
const LOOKED_AT = 14; // of the clean ones, this many are searched for faces
const EDGE_SECONDS = 0.5; // the very first and last moments are often a cut or a fade
const VIEW_WIDTH = 360; // the 9:16 picture inside the face model's square
const VIEW_LEFT = (MODEL_SIZE - VIEW_WIDTH) / 2;
const SMALL_STEP = 8; // every 8th pixel is kept to compare pictures (45 x 80)
const STILL_SPREAD = 8; // a spot that usually changes less than this (of 255) is a still part of the view
const STILL_AT_LEAST = 0.1; // with less of the picture still than this (a moving camera), every spot is compared
const CHANGED = 45; // a still spot this far (of 255) from its usual grey has something else on it
const EXTRA_ALLOWED = 0.03; // of the still parts: what the speaker moving a little changes
const EXTRA_BAD = 0.06; // this much changed costs the whole score below
const BLOCK = 8; // graphics are looked for in blocks of this many pixels
const FLAT = 7; // a block whose grey differs less than this (of 255) is one flat colour
const BRIGHT = 215; // flat and brighter than this, or strongly coloured: drawn on top, not filmed
const STRONG = 0.5; // how far from grey a colour is, 0 to 1
const LETTER_JUMP = 150; // a bright pixel and one this much darker (of 255) inside one block: most likely lettering
const FLAT_ALLOWED = 0.012; // of the picture, beyond what its cleanest moments have
const FLAT_BAD = 0.04; // this much more costs the whole score below
const EYES_OPEN = 0.9; // (see eyeModel.js) a little doubt is enough to take another picture
const BLURRY = 0.6; // of the usual sharpness
const GOOD_FACE_HEIGHT = 0.3; // of the picture; a bigger face is no better

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
const orAll = (list, test) => {
  const kept = list.filter(test);
  return kept.length > 0 ? kept : list;
};

/*
  Step 1, before any face is looked for: leaves out the pictures with something extra on them. Each picture is
  { small, graphic, whole }: a tiny grey copy, the share of it that looks drawn on, and whether it is in a
  whole-picture (blurred) stretch. Gives back the clean ones, each with `marks`: how much is still extra on it (0 = nothing).
*/
export function cleanPictures(pictures) {
  if (pictures.length === 0) return [];
  let pool = orAll(pictures, (p) => !p.whole);
  const extra = extraOn(pool);
  const asCleanQuarter = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 4)]; // as clean as the cleanest quarter
  const cleanChange = asCleanQuarter([...extra.values()]);
  const cleanFlat = asCleanQuarter(pool.map((p) => p.graphic));
  const moreFlat = (p) => Math.max(0, p.graphic - cleanFlat);
  const marks = new Map(pool.map((p) => [p, Math.min(1, extra.get(p) / EXTRA_BAD) + Math.min(1, moreFlat(p) / FLAT_BAD)]));
  pool = orAll(pool, (p) => moreFlat(p) <= FLAT_ALLOWED);
  pool = orAll(pool, (p) => extra.get(p) <= Math.max(EXTRA_ALLOWED, cleanChange * 1.5));
  return pool.map((p) => ({ ...p, marks: marks.get(p) }));
}

/*
  Step 2: the best of the clean pictures. Each now also has { faces, sharpness, eyes }: its faces (shares of the picture, with
  `eyesX` when known), how sharp the main face is, and how open its eyes are (0 to 1).
*/
export function chooseCoverPicture(pictures) {
  if (pictures.length === 0) return null;
  let pool = orAll(pictures, (p) => p.faces.length > 0);
  pool = orAll(pool, (p) => p.eyes >= EYES_OPEN);
  const usualSharpness = median(pool.map((p) => p.sharpness));
  pool = orAll(pool, (p) => p.sharpness >= usualSharpness * BLURRY);

  const score = (p) => {
    const face = tallest(p.faces);
    if (!face) return -p.marks;
    const size = Math.min(face.bottom - face.top, GOOD_FACE_HEIGHT) / GOOD_FACE_HEIGHT;
    // eyes in the middle of the face box = looking at the camera; off to one side = turned away
    const turned = face.eyesX === undefined ? 0 : Math.abs(face.eyesX - (face.left + face.right) / 2) / (0.3 * (face.right - face.left));
    const sharp = usualSharpness > 0 ? Math.min(1, p.sharpness / (2 * usualSharpness)) : 0;
    const room = Math.min(1, Math.max(0, ...freeBands(p.faces).map((band) => band.bottom - band.top)) / 0.34);
    return size + 0.6 * (1 - Math.min(1, turned)) + 0.4 * sharp + 0.8 * room - p.marks;
  };
  return pool.reduce((best, p) => (score(p) > score(best) ? p : best));
}

// For each candidate, the share of the still parts of the view that look different in it: something was added or the view changed.
function extraOn(pool) {
  const usual = Array.from(pool[0].small, (_, i) => median(pool.map((c) => c.small[i])));
  let still = usual.map((grey, i) => median(pool.map((c) => Math.abs(c.small[i] - grey))) < STILL_SPREAD);
  if (still.filter(Boolean).length < usual.length * STILL_AT_LEAST) still = still.map(() => true);
  const spots = still.filter(Boolean).length;
  return new Map(pool.map((c) => [c, c.small.reduce((sum, grey, i) => sum + (still[i] && Math.abs(grey - usual[i]) > CHANGED ? 1 : 0), 0) / spots]));
}

// How much the grey changes from pixel to pixel inside a box of the square picture: high for a sharp face, low for a blurred one.
function sharpnessOf(bgr, box) {
  const grey = (x, y) => {
    const i = (y * MODEL_SIZE + x) * 3;
    return 0.11 * bgr[i] + 0.59 * bgr[i + 1] + 0.3 * bgr[i + 2];
  };
  const clamp = (value) => Math.min(Math.max(Math.round(value), 1), MODEL_SIZE - 2);
  let sum = 0;
  let squares = 0;
  let count = 0;
  for (let y = clamp(box.y); y < clamp(box.y + box.height); y++) {
    for (let x = clamp(box.x); x < clamp(box.x + box.width); x++) {
      const change = 4 * grey(x, y) - grey(x - 1, y) - grey(x + 1, y) - grey(x, y - 1) - grey(x, y + 1);
      sum += change;
      squares += change * change;
      count++;
    }
  }
  return count > 0 ? squares / count - (sum / count) ** 2 : 0;
}

// The share of the picture that looks drawn on rather than filmed: flat bright or strongly coloured (banners, buttons, labels,
// slides), or white next to black (lettering).
function graphicShare(bgr) {
  let graphic = 0;
  let blocks = 0;
  for (let top = 0; top < MODEL_SIZE; top += BLOCK) {
    for (let left = VIEW_LEFT; left + BLOCK <= VIEW_LEFT + VIEW_WIDTH; left += BLOCK) {
      let low = 255;
      let high = 0;
      const sum = [0, 0, 0];
      for (let y = top; y < top + BLOCK; y++) {
        for (let x = left; x < left + BLOCK; x++) {
          const i = (y * MODEL_SIZE + x) * 3;
          const grey = 0.11 * bgr[i] + 0.59 * bgr[i + 1] + 0.3 * bgr[i + 2];
          low = Math.min(low, grey);
          high = Math.max(high, grey);
          for (let colour = 0; colour < 3; colour++) sum[colour] += bgr[i + colour];
        }
      }
      blocks++;
      if (high > BRIGHT && high - low > LETTER_JUMP) graphic++;
      if (high - low > FLAT) continue;
      const most = Math.max(...sum) / (BLOCK * BLOCK);
      const least = Math.min(...sum) / (BLOCK * BLOCK);
      if ((low + high) / 2 > BRIGHT || (most > 60 && (most - least) / most > STRONG)) graphic++;
    }
  }
  return graphic / blocks;
}

// What cleanPictures needs to know about one picture of the square the face model looks at.
function describe(bgr) {
  const small = new Uint8Array((VIEW_WIDTH / SMALL_STEP) * (MODEL_SIZE / SMALL_STEP));
  let at = 0;
  for (let y = 0; y < MODEL_SIZE; y += SMALL_STEP) {
    for (let x = VIEW_LEFT; x < VIEW_LEFT + VIEW_WIDTH; x += SMALL_STEP) {
      const i = (y * MODEL_SIZE + x) * 3;
      small[at++] = 0.11 * bgr[i] + 0.59 * bgr[i + 1] + 0.3 * bgr[i + 2];
    }
  }
  return { small, graphic: graphicShare(bgr) };
}

// The faces of one picture, and how sharp the main one is. `main` is that face in the square's own pixels.
async function findPeople(bgr) {
  const boxes = await findFaces(bgr);
  const faces = boxes.map((box) => ({
    left: (box.x - VIEW_LEFT) / VIEW_WIDTH,
    right: (box.x + box.width - VIEW_LEFT) / VIEW_WIDTH,
    top: box.y / MODEL_SIZE,
    bottom: (box.y + box.height) / MODEL_SIZE,
    eyesX: box.eyes && (box.eyes.x - VIEW_LEFT) / VIEW_WIDTH,
  }));
  const main = boxes.reduce((best, box) => (!best || box.height > best.height ? box : best), null);
  return { faces, main, sharpness: main ? sharpnessOf(bgr, main) : 0 };
}

// Up to `count` of the list, spread evenly from its start to its end.
const spread = (list, count) =>
  list.length <= count ? list : Array.from({ length: count }, (_, i) => list[Math.floor((i * list.length) / count)]);

/*
  Looks through the vertical video `videoPath` and gives back { at, faces }: where to seek to for the cover picture, in seconds,
  and the faces in that picture. `plan` (reframe-N.json, may be null) says which stretches show the whole picture.
*/
export async function pickCoverFrame(videoPath, plan) {
  const { fps, seconds } = await readRate(videoPath);
  const step = Math.max(1, Math.floor((seconds * fps) / PICTURES));
  const inWhole = (t) => (plan?.fitSegments ?? []).some((segment) => t >= segment.start && t <= segment.end);
  const pictures = [];
  const onPicture = (bgr, index) => {
    const number = index * step;
    const t = number / fps;
    if ((t < EDGE_SECONDS || t > seconds - EDGE_SECONDS) && seconds > 2 * EDGE_SECONDS) return;
    pictures.push({ number, whole: inWhole(t), square: Buffer.from(bgr), ...describe(bgr) });
  };
  // every `step`th picture of the video, so the number of a picture says exactly when it is on screen
  await readPictures(videoPath, onPicture, `select=not(mod(n\\,${step}))`);

  // Finding faces is the slow part, so only some of the clean pictures are looked at.
  const looked = [];
  for (const picture of spread(cleanPictures(pictures), LOOKED_AT)) looked.push({ ...picture, ...(await findPeople(picture.square)) });
  // The eyes are looked at after all the faces are found: switching between the two models picture by picture is slower.
  for (const picture of looked) picture.eyes = picture.main ? await eyesOpen(picture.square, picture.main) : 1;

  const best = chooseCoverPicture(looked);
  if (!best) return { at: 0, faces: [] };
  return { at: Math.max(0, (best.number - 0.5) / fps), faces: best.faces }; // half a picture early, so the seek lands on this one
}

async function readRate(videoPath) {
  const { stdout } = await execFileAsync("ffprobe", [
    "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=avg_frame_rate:format=duration", "-of", "json", videoPath,
  ]).catch((error) => {
    throw new Error("The clip could not be read as a video.", { cause: error });
  });
  const info = JSON.parse(stdout);
  const [top, bottom] = String(info.streams[0].avg_frame_rate).split("/").map(Number);
  return { fps: top / (bottom || 1) || 30, seconds: Number(info.format.duration) };
}
