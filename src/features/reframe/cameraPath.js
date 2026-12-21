/*
  AI Reframe: from where the speaker's face is over time, plan a "camera" that follows it.
  Only numbers go in and out here, so it is easy to test.

  The output picture is a tall 9:16 window cut out of the wide video:
  - it is as tall as the video, or a little shorter when the face is small (a gentle zoom in, the same for the whole clip)
  - it follows the face smoothly, with the face a bit above the middle, like a person filming would frame it
  - it holds still while the face only wobbles a little (a "dead zone", see below) and glides when the speaker really moves,
    so the picture does not shake
  - when the video cuts to another shot, the face suddenly jumps or changes size; the window jumps with it instead of sliding across (smoothing happens inside each shot only)
*/
const OUTPUT_RATIO = 9 / 16;
const FACE_SHARE_OF_HEIGHT = 0.22; // the face should fill about this much of the window's height
const MAX_ZOOM = 1.5;
const FACE_HEIGHT_POSITION = 0.38; // the face sits this far down from the top of the window
const SMOOTHING = 0.25; // 1 = jump to the face at once, small = move slowly. Applied once forwards and once backwards.
// The face box found by the model wobbles by a few pixels from picture to picture, and a speaker always sways a little.
// The camera ignores a face that stays inside this "dead zone" around the window's middle (as a share of the window's size),
// and only moves when the face leaves it. Sideways it is smaller than up and down, because a sideways move shows more.
const DEAD_ZONE_X = 0.07;
const DEAD_ZONE_Y = 0.1;
const KEYFRAMES_PER_SECOND = 30; // how often the window's position is set: once per picture of the video, so it glides instead of stepping
const CUT_JUMP = 0.15; // a face that moves more than this share of the video's width between two pictures is a new shot, not a movement
const CUT_SIZE_CHANGE = 1.4; // a face that gets this many times bigger or smaller between two pictures is also a new shot (a cut from a close-up to a wide shot)
const CUT_MAX_GAP_SECONDS = 0.5; // (only when the two pictures are this close in time; over a longer gap we cannot tell)
const FIT_AFTER_SECONDS = 1.2; // no face for this long (a slide, a screen recording, an animation): show the whole picture instead of a crop
// A face smaller than this share of the picture's height is not "a person speaking to the camera": it is a small webcam corner over a
// screen share, or a wide scene. That is shown whole (like a slide), because a crop would show a part of the layout that makes no sense.
const MIN_SPEAKER_FACE_SHARE = 0.09;
const MIN_FACE_SHARE = 0.15; // if the face is found in less than this share of the pictures, follow nothing and crop the centre

/*
  `samples`: one per picture taken from the clip, in time order: { t (seconds), face } where face is
  { cx, cy, height } in the video's own pixels (the middle of the face and its height), or null when none was found.

  Returns { mode, facesFoundShare, crop: { width, height }, keyframes: [{ t, x, y }], fitSegments: [{ start, end }] }.
  mode is "tracked", or "centered" when there were too few faces to follow. x and y are the window's top-left corner.
  fitSegments are the stretches (in seconds) with no speaker on screen, like a slide or a screen recording. A crop would show a
  random piece of such a picture (often a blank one), so renderReframe.js shows the whole picture there instead, fitted in the tall
  frame on a blurred copy of itself. With too few faces ("centered") that is the whole clip.
*/
export function planCameraPath({ samples, sourceWidth, sourceHeight, clipSeconds }) {
  const withFace = samples.filter((sample) => sample.face);
  const facesFoundShare = samples.length ? withFace.length / samples.length : 0;

  if (facesFoundShare < MIN_FACE_SHARE || withFace.length < 2) {
    const crop = getCropSize(sourceWidth, sourceHeight, 1);
    return {
      mode: "centered",
      facesFoundShare,
      crop,
      keyframes: [{ t: 0, x: even((sourceWidth - crop.width) / 2), y: even((sourceHeight - crop.height) / 2) }],
      fitSegments: [{ start: 0, end: Math.max(clipSeconds, samples.length ? samples[samples.length - 1].t : 0) }],
    };
  }

  const zoom = clamp(
    (FACE_SHARE_OF_HEIGHT * sourceHeight) / median(withFace.map((sample) => sample.face.height)),
    1,
    MAX_ZOOM,
  );
  const crop = getCropSize(sourceWidth, sourceHeight, zoom);

  // One piece per shot. Each piece has the times and wanted window middles of its pictures, already smoothed.
  const shots = splitIntoShots(withFace, sourceWidth).map((shot) => ({
    times: shot.map((sample) => sample.t),
    x: smoothBothWays(holdSteady(shot.map((sample) => sample.face.cx), DEAD_ZONE_X * crop.width)),
    y: smoothBothWays(holdSteady(shot.map((sample) => sample.face.cy + (0.5 - FACE_HEIGHT_POSITION) * crop.height), DEAD_ZONE_Y * crop.height)),
  }));

  const keyframes = [];
  const lastTime = Math.max(clipSeconds, samples[samples.length - 1].t);
  for (let t = 0; t < lastTime + 1e-9; t += 1 / KEYFRAMES_PER_SECOND) {
    const shot = findShot(shots, t);
    keyframes.push({
      t: Math.round(t * 1000) / 1000,
      // Not rounded to whole pixels: the video is made bigger before it is cut (see renderReframe.js), so a small move stays small.
      x: tenths(clamp(interpolate(shot.times, shot.x, t) - crop.width / 2, 0, sourceWidth - crop.width)),
      y: tenths(clamp(interpolate(shot.times, shot.y, t) - crop.height / 2, 0, sourceHeight - crop.height)),
    });
  }
  return { mode: "tracked", facesFoundShare, crop, keyframes, fitSegments: findFaceless(samples, lastTime, sourceHeight) };
}

// The stretches with no speaker for at least FIT_AFTER_SECONDS: no face, or (when `sourceHeight` is given) only a tiny one.
// A stretch runs from its first picture without a speaker to the next picture with one.
export function findFaceless(samples, endTime, sourceHeight = 0) {
  const segments = [];
  let start = null;
  for (const sample of samples) {
    const speaker = Boolean(sample.face) && sample.face.height >= MIN_SPEAKER_FACE_SHARE * sourceHeight;
    if (!speaker && start === null) start = sample.t;
    if (speaker && start !== null) {
      if (sample.t - start >= FIT_AFTER_SECONDS) segments.push({ start, end: sample.t });
      start = null;
    }
  }
  if (start !== null && endTime - start >= FIT_AFTER_SECONDS) segments.push({ start, end: endTime });
  return segments;
}

// The window's size: as tall as the video divided by the zoom, 9:16, and never wider than the video. Sizes are even, which video needs.
export function getCropSize(sourceWidth, sourceHeight, zoom) {
  let height = sourceHeight / zoom;
  let width = height * OUTPUT_RATIO;
  if (width > sourceWidth) {
    width = sourceWidth; // a video that is already narrow
    height = width / OUTPUT_RATIO;
  }
  return { width: even(width), height: even(Math.min(height, sourceHeight)) };
}

// Splits the pictures that have a face into shots: a new shot starts where the face jumps or suddenly changes size (see CUT_JUMP, CUT_SIZE_CHANGE).
export function splitIntoShots(withFace, sourceWidth) {
  const shots = [[withFace[0]]];
  for (let i = 1; i < withFace.length; i++) {
    const before = withFace[i - 1];
    const now = withFace[i];
    const jumped = Math.abs(now.face.cx - before.face.cx) > CUT_JUMP * sourceWidth;
    const resized = Math.max(now.face.height, before.face.height) / Math.min(now.face.height, before.face.height) > CUT_SIZE_CHANGE;
    const isCut = now.t - before.t <= CUT_MAX_GAP_SECONDS && (jumped || resized);
    if (isCut) shots.push([now]);
    else shots[shots.length - 1].push(now);
  }
  return shots;
}

// The shot that is on screen at time t. A shot ends halfway between its last picture and the next shot's first picture.
function findShot(shots, t) {
  for (let i = 0; i < shots.length - 1; i++) {
    const lastTime = shots[i].times[shots[i].times.length - 1];
    const nextTime = shots[i + 1].times[0];
    if (t < (lastTime + nextTime) / 2) return shots[i];
  }
  return shots[shots.length - 1];
}

/*
  The "dead zone". `wanted` is where the face is, picture after picture. The camera starts on the first face and
  stays exactly where it is while the face is within `deadZone` of it. When the face goes further away, the camera
  moves just far enough to keep the face at the edge of the zone. A face that only wobbles gives a camera that
  does not move at all; a speaker who walks away is followed.
*/
export function holdSteady(wanted, deadZone) {
  let camera = wanted[0];
  return wanted.map((value) => {
    if (value > camera + deadZone) camera = value - deadZone;
    else if (value < camera - deadZone) camera = value + deadZone;
    return camera;
  });
}

// Smooths a list of numbers by letting each one drift towards the next, once forwards and once backwards.
// Doing both means the camera is neither late nor early.
function smoothBothWays(values) {
  const forward = [];
  values.forEach((value, i) => forward.push(i === 0 ? value : forward[i - 1] + SMOOTHING * (value - forward[i - 1])));
  const result = [...forward];
  for (let i = result.length - 2; i >= 0; i--) result[i] = result[i + 1] + SMOOTHING * (forward[i] - result[i + 1]);
  return result;
}

// The value at time t on a line drawn through the points. Before the first point and after the last it stays flat.
function interpolate(times, values, t) {
  if (t <= times[0]) return values[0];
  if (t >= times[times.length - 1]) return values[values.length - 1];
  let i = 1;
  while (times[i] < t) i++;
  const share = (t - times[i - 1]) / (times[i] - times[i - 1]);
  return values[i - 1] + share * (values[i] - values[i - 1]);
}

function median(numbers) {
  const sorted = [...numbers].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

const clamp = (value, low, high) => Math.min(Math.max(value, low), high);
const even = (value) => Math.floor(value / 2) * 2;
const tenths = (value) => Math.round(value * 10) / 10;
