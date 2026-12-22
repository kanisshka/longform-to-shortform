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
const FIT_AFTER_SECONDS = 1.2; // inside one camera shot, a change shorter than this (a turned head, one wrong detection) does not switch the framing
// A face smaller than this share of the picture's height is not "a person speaking to the camera": it is a small webcam corner over a
// screen share, or a wide scene. That is shown whole (like a slide), because a crop would show a part of the layout that makes no sense.
const MIN_SPEAKER_FACE_SHARE = 0.09;
// A face with more than this share of itself outside the picture (a head cut off at the top while the camera shows hands or a product) is not talking to the camera.
const MAX_CUT_OFF_SHARE = 0.2;

/*
  THE FRAMING RULE: while a speaker faces the camera, the 9:16 window follows them. At all other times (a product, hands, a slide,
  a screen recording) the whole wide picture is shown, with a blurred copy above and below.

  `samples`: one per picture taken from the clip, in time order: { t (seconds), face } where face is
  { cx, cy, height, width } in the video's own pixels (the middle of the face and its size), or null when none was found.
  `cuts`: the times where the video cuts to another camera shot.

  Returns { mode, facesFoundShare, crop: { width, height }, keyframes: [{ t, x, y }], fitSegments: [{ start, end }] }.
  mode is "tracked", or "centered" when there is no speaker to follow at all. x and y are the window's top-left corner.
  fitSegments are the stretches (in seconds) that show the whole picture (renderReframe.js). With mode "centered" that is the whole clip.
*/
export function planCameraPath({ samples, sourceWidth, sourceHeight, clipSeconds, cuts = [] }) {
  const withFace = samples.filter((sample) => sample.face);
  const facesFoundShare = samples.length ? withFace.length / samples.length : 0;
  const lastTime = Math.max(clipSeconds, samples.length ? samples[samples.length - 1].t : 0);
  const fitSegments = findWholePictureStretches({ samples, cuts, endTime: lastTime, sourceWidth, sourceHeight });
  const wholeSeconds = fitSegments.reduce((sum, { start, end }) => sum + end - start, 0);

  if (withFace.length < 2 || wholeSeconds >= lastTime - 0.001) {
    const crop = getCropSize(sourceWidth, sourceHeight, 1);
    return {
      mode: "centered",
      facesFoundShare,
      crop,
      keyframes: [{ t: 0, x: even((sourceWidth - crop.width) / 2), y: even((sourceHeight - crop.height) / 2) }],
      fitSegments: [{ start: 0, end: lastTime }],
    };
  }

  const zoom = clamp(
    (FACE_SHARE_OF_HEIGHT * sourceHeight) / median(withFace.map((sample) => sample.face.height)),
    1,
    MAX_ZOOM,
  );
  const crop = getCropSize(sourceWidth, sourceHeight, zoom);

  // One piece per shot. Each piece has the times and wanted window middles of its pictures, already smoothed.
  const shots = splitIntoShots(withFace, sourceWidth, cuts).map((shot) => ({
    times: shot.map((sample) => sample.t),
    x: smoothBothWays(holdSteady(shot.map((sample) => sample.face.cx), DEAD_ZONE_X * crop.width)),
    y: smoothBothWays(holdSteady(shot.map((sample) => sample.face.cy + (0.5 - FACE_HEIGHT_POSITION) * crop.height), DEAD_ZONE_Y * crop.height)),
  }));

  // A position for every picture of the video, plus one exactly on every cut, so the window moves on the cut and not a picture later.
  const grid = Array.from({ length: Math.floor(lastTime * KEYFRAMES_PER_SECOND + 1e-6) + 1 }, (_, i) => Math.round((i / KEYFRAMES_PER_SECOND) * 1000) / 1000);
  const onCuts = cuts.filter((cut) => cut > 0 && cut < lastTime).map((cut) => Math.floor(cut * 1000) / 1000);
  const keyframes = [...new Set([...grid, ...onCuts])].sort((a, b) => a - b).map((t) => {
    const shot = findShot(shots, t, cuts);
    return {
      t,
      // Not rounded to whole pixels: the video is made bigger before it is cut (see renderReframe.js), so a small move stays small.
      x: tenths(clamp(interpolate(shot.times, shot.x, t) - crop.width / 2, 0, sourceWidth - crop.width)),
      y: tenths(clamp(interpolate(shot.times, shot.y, t) - crop.height / 2, 0, sourceHeight - crop.height)),
    };
  });
  return { mode: "tracked", facesFoundShare, crop, keyframes, fitSegments };
}

// Is this face a speaker facing the camera: big enough, and (almost) all of it inside the picture?
export function isSpeakerFace(face, sourceWidth, sourceHeight) {
  if (!face || face.height < MIN_SPEAKER_FACE_SHARE * sourceHeight) return false;
  // How much of the face's box sticks out of the picture, top and bottom, then left and right.
  const outside = (middle, size, limit) => (Math.max(0, size / 2 - middle) + Math.max(0, middle + size / 2 - limit)) / size;
  return outside(face.cy, face.height, sourceHeight) <= MAX_CUT_OFF_SHARE && outside(face.cx, face.width ?? face.height * 0.75, sourceWidth) <= MAX_CUT_OFF_SHARE;
}

/*
  The stretches that show the whole picture (see THE FRAMING RULE above).
  It is decided camera shot by camera shot, so the switch lands exactly on the cut, however short the shot is.
  Inside one shot, a run of pictures with (or without) a speaker that lasts FIT_AFTER_SECONDS counts as what it is; a shorter one
  follows what most of the shot is, so a turned head does not make the framing flicker.
*/
export function findWholePictureStretches({ samples, cuts = [], endTime, sourceWidth, sourceHeight }) {
  const edges = [0, ...cuts.filter((cut) => cut > 0 && cut < endTime), endTime];
  const segments = [];
  let mostlySpeaker = true; // a shot too short to have a picture of its own goes with the shot before it
  for (let i = 0; i < edges.length - 1; i++) {
    const [start, end] = [edges[i], edges[i + 1]];
    const last = i === edges.length - 2;
    const inShot = samples.filter((sample) => sample.t >= start && (sample.t < end || last));

    const runs = []; // neighbouring pictures that agree: { speaker, from, count }
    for (const sample of inShot) {
      const speaker = isSpeakerFace(sample.face, sourceWidth, sourceHeight);
      if (runs.at(-1)?.speaker === speaker) runs.at(-1).count++;
      else runs.push({ speaker, from: runs.length === 0 ? start : sample.t, count: 1 });
    }
    if (inShot.length > 0) mostlySpeaker = runs.reduce((sum, run) => sum + (run.speaker ? run.count : 0), 0) * 2 >= inShot.length;
    else runs.push({ speaker: mostlySpeaker, from: start });

    runs.forEach((run, r) => {
      const until = runs[r + 1]?.from ?? end;
      const speaker = until - run.from >= FIT_AFTER_SECONDS ? run.speaker : mostlySpeaker;
      if (speaker) return;
      // Stretches that touch are joined into one.
      if (segments.length > 0 && segments.at(-1).end >= run.from) segments.at(-1).end = until;
      else segments.push({ start: run.from, end: until });
    });
  }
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

// Splits the pictures that have a face into shots: a new shot starts at a cut of the video, and also where the face jumps or suddenly
// changes size (see CUT_JUMP, CUT_SIZE_CHANGE), for a cut that looks too much like the shot before it to be noticed.
export function splitIntoShots(withFace, sourceWidth, cuts = []) {
  const shots = [[withFace[0]]];
  for (let i = 1; i < withFace.length; i++) {
    const before = withFace[i - 1];
    const now = withFace[i];
    const jumped = Math.abs(now.face.cx - before.face.cx) > CUT_JUMP * sourceWidth;
    const resized = Math.max(now.face.height, before.face.height) / Math.min(now.face.height, before.face.height) > CUT_SIZE_CHANGE;
    const cutBetween = cuts.some((cut) => cut > before.t && cut <= now.t);
    const isCut = cutBetween || (now.t - before.t <= CUT_MAX_GAP_SECONDS && (jumped || resized));
    if (isCut) shots.push([now]);
    else shots[shots.length - 1].push(now);
  }
  return shots;
}

// The shot that is on screen at time t. A shot ends on the video's cut; without one, halfway between its last picture and the next shot's first.
function findShot(shots, t, cuts) {
  for (let i = 0; i < shots.length - 1; i++) {
    const lastTime = shots[i].times[shots[i].times.length - 1];
    const nextTime = shots[i + 1].times[0];
    const end = cuts.findLast((cut) => cut > lastTime && cut <= nextTime) ?? (lastTime + nextTime) / 2;
    if (t < end - 0.0015) return shots[i]; // the margin: a time rounded to the cut belongs to the new shot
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
