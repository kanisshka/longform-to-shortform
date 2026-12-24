/*
  AI Reframe: how much each person's jaw moves, to tell who is speaking.

  12 pictures a second are taken from the clip, in grey. In each one, for each person, two small patches are looked at: the
  chin and the nose. For each patch we find how far it moved up or down since the picture before. A nod moves both the same
  way; talking moves the chin and leaves the nose. So the difference between the two is how much the jaw moved.
  (Comparing the mouth picture itself did not work: the fine hair of a beard looks like movement even when the mouth is shut.)
*/
import { spawn } from "node:child_process";

const PICTURES_PER_SECOND = 12;
const PICTURE_WIDTH = 960; // big enough to see a chin, small enough to read quickly
const PATCH_WIDTH = 32;
const PATCH_HEIGHT = 24;
const REACH = 3; // how far up and down (in patch pixels) a patch is looked for
const SLIDE = 2; // and how far to the sides

// How much two patches differ with `before` moved by (dx, dy), added up over the middle of the patch.
function difference(before, now, width, height, dx, dy) {
  let total = 0;
  for (let y = REACH; y < height - REACH; y++) {
    for (let x = SLIDE; x < width - SLIDE; x++) total += Math.abs(now[y * width + x] - before[(y + dy) * width + x + dx]);
  }
  return total;
}

/*
  How far down the picture in a patch moved from `before` to `now`, in patch pixels, with a fraction (up is negative).
  Every height is tried, and the fraction comes from how the two neighbours of the best one compare.
*/
export function verticalShift(before, now, width = PATCH_WIDTH, height = PATCH_HEIGHT) {
  const costs = [];
  for (let dy = -REACH; dy <= REACH; dy++) {
    let best = Infinity;
    for (let dx = -SLIDE; dx <= SLIDE; dx++) best = Math.min(best, difference(before, now, width, height, dx, dy));
    costs.push(best);
  }
  const i = costs.indexOf(Math.min(...costs));
  if (i === 0 || i === costs.length - 1) return REACH - i;
  const bend = costs[i - 1] - 2 * costs[i] + costs[i + 1];
  const fraction = bend === 0 ? 0 : (costs[i - 1] - costs[i + 1]) / (2 * bend);
  return REACH - i - fraction;
}

// Shrinks the rectangle `rect` of a grey picture into a patch, each patch pixel the average of the pixels it covers.
function cutPatch(picture, width, height, rect) {
  const patch = new Float32Array(PATCH_WIDTH * PATCH_HEIGHT);
  const inside = (value, limit) => Math.min(limit, Math.max(0, value));
  for (let y = 0; y < PATCH_HEIGHT; y++) {
    const top = inside(Math.floor(rect.y + (y / PATCH_HEIGHT) * rect.height), height - 1);
    const bottom = inside(Math.ceil(rect.y + ((y + 1) / PATCH_HEIGHT) * rect.height), height);
    for (let x = 0; x < PATCH_WIDTH; x++) {
      const left = inside(Math.floor(rect.x + (x / PATCH_WIDTH) * rect.width), width - 1);
      const right = inside(Math.ceil(rect.x + ((x + 1) / PATCH_WIDTH) * rect.width), width);
      let total = 0;
      let count = 0;
      for (let row = top; row < Math.max(top + 1, bottom); row++) {
        for (let column = left; column < Math.max(left + 1, right); column++, count++) total += picture[row * width + column];
      }
      patch[y * PATCH_WIDTH + x] = total / count;
    }
  }
  return patch;
}

/*
  Measures both jaws from `start` to `end` seconds of the clip. `pictures` are the moments both people were found,
  { t, pair: [left, right] }, each face with a `mouth` point in the video's pixels.
  Returns [{ t, left, right, leftChange, rightChange }]: the movement of each jaw, and how much each chin changed at all
  (0 for a still photo).
*/
export async function measureMouths(clipPath, { start, end, pictures, sourceWidth, sourceHeight }) {
  const width = Math.min(PICTURE_WIDTH, sourceWidth);
  const height = Math.round((sourceHeight * width) / sourceWidth / 2) * 2;
  const scale = width / sourceWidth;

  // The chin and nose rectangles of one person at time t: those of the nearest moment the face was found.
  const places = (t, side) => {
    const nearest = pictures.reduce((best, picture) => (Math.abs(picture.t - t) < Math.abs(best.t - t) ? picture : best));
    const face = nearest.pair[side];
    const fromMouth = (above) => ({
      x: (face.mouth.x - 0.3 * face.width) * scale,
      y: (face.mouth.y - above * face.height) * scale,
      width: 0.6 * face.width * scale,
      height: 0.3 * face.height * scale,
    });
    return { chin: fromMouth(0.02), nose: fromMouth(0.34) };
  };

  const frames = [];
  let before = null;
  await readGreyPictures(clipPath, { start, end, width, height }, (picture, index) => {
    const t = start + index / PICTURES_PER_SECOND;
    if (before) {
      const [left, right] = [0, 1].map((side) => {
        const { chin, nose } = places(t, side);
        // The same place in both pictures, so only real movement is counted.
        const both = (rect) => [cutPatch(before, width, height, rect), cutPatch(picture, width, height, rect)];
        const [chinBefore, chinNow] = both(chin);
        const change = difference(chinBefore, chinNow, PATCH_WIDTH, PATCH_HEIGHT, 0, 0) / (PATCH_WIDTH * PATCH_HEIGHT);
        return { moved: Math.abs(verticalShift(chinBefore, chinNow) - verticalShift(...both(nose))), change };
      });
      frames.push({ t, left: left.moved, right: right.moved, leftChange: left.change, rightChange: right.change });
    }
    before = Buffer.from(picture);
  });
  return frames;
}

// Hands the pictures of one part of the clip to `onPicture(grey, index)` one at a time, as FFmpeg makes them.
async function readGreyPictures(clipPath, { start, end, width, height }, onPicture) {
  const ffmpeg = spawn(
    "ffmpeg",
    [
      "-v", "error",
      "-ss", String(start),
      "-t", String(end - start),
      "-i", clipPath,
      "-an",
      "-vf", `fps=${PICTURES_PER_SECOND}:round=up,scale=${width}:${height},format=gray`,
      "-f", "rawvideo",
      "pipe:1",
    ],
    { stdio: ["ignore", "pipe", "ignore"] },
  );
  const finished = new Promise((resolve, reject) => {
    ffmpeg.on("error", reject);
    ffmpeg.on("close", (code) => (code === 0 ? resolve() : reject(new Error("Pictures could not be taken from the clip."))));
  });
  finished.catch(() => {}); // reported below, once the pictures have been read

  const size = width * height;
  let pending = Buffer.alloc(0);
  let index = 0;
  for await (const chunk of ffmpeg.stdout) {
    pending = Buffer.concat([pending, chunk]);
    while (pending.length >= size) {
      onPicture(pending.subarray(0, size), index++);
      pending = pending.subarray(size);
    }
  }
  await finished;
}
