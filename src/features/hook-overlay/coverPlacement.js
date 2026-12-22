/*
  Where the hook goes on the cover page so it never covers the speaker's face.
  Pure maths, no files: the plan from detectFaces.js (reframe-N.json) says where the face is in the video's own pixels, and this turns it
  into a rectangle in the 720 x 1280 vertical frame, then picks a hook position near the wanted one that does not touch it.
*/
const FRAME_W = 720;
const FRAME_H = 1280;
const MARGIN = 0.03; // % of the height kept free between the hook and the face
const EDGE = 0.06; // the hook centre stays between 6% and 80% of the height (the bottom is where the app's buttons are)
const EDGE_BOTTOM = 0.8;
const NEARBY_SECONDS = 0.5; // how far from the cover's moment a face still counts as the one in its picture (faces are looked for 3 times a second)

// The face as a rectangle { top, bottom, left, right } in the vertical frame (0..1 of the frame), in the picture at time `t`.
// null when that picture has no face. A face seen at another time does not count: the cover may be a slide, with the speaker only later.
export function faceRectOnCover(plan, t = 0) {
  const wholePicture = (time) => plan.mode === "centered" || (plan.fitSegments ?? []).some((segment) => time >= segment.start && time <= segment.end);
  const cutBetween = (time) => (plan.cuts ?? []).some((cut) => cut > Math.min(time, t) && cut <= Math.max(time, t));
  const samples = (plan?.samples ?? []).filter(
    (sample) => sample.face && Math.abs(sample.t - t) <= NEARBY_SECONDS && wholePicture(sample.t) === wholePicture(t) && !cutBetween(sample.t),
  );
  if (samples.length === 0) return null;
  const sample = samples.reduce((best, s) => (Math.abs(s.t - t) < Math.abs(best.t - t) ? s : best));
  const { cx, cy, height } = sample.face;
  let x, y, size;
  if (wholePicture(sample.t)) {
    const scale = FRAME_W / plan.sourceWidth;
    const offsetY = (FRAME_H - plan.sourceHeight * scale) / 2;
    x = cx * scale;
    y = cy * scale + offsetY;
    size = height * scale;
  } else {
    const key = [...plan.keyframes].reverse().find((k) => k.t <= sample.t) ?? plan.keyframes[0];
    const scale = FRAME_H / plan.crop.height;
    x = (cx - key.x) * scale;
    y = (cy - key.y) * scale;
    size = height * scale;
  }
  return {
    left: Math.max(0, (x - 0.6 * size) / FRAME_W),
    right: Math.min(1, (x + 0.6 * size) / FRAME_W),
    top: Math.max(0, (y - 0.7 * size) / FRAME_H),
    bottom: Math.min(1, (y + 0.65 * size) / FRAME_H),
  };
}

/*
  `wanted` and the result are the hook block's centre as a share of the height (0..1). `hookHeight` is the block's height as a share.
  The hook is full width, so only the face's top and bottom matter. With no face the wanted spot is kept.
*/
export function placeHookAwayFromFace({ wanted, hookHeight, face }) {
  const lo = EDGE + hookHeight / 2;
  const hi = EDGE_BOTTOM - hookHeight / 2;
  const clamp = (v) => Math.min(Math.max(v, lo), Math.max(lo, hi));
  const start = clamp(wanted);
  if (!face) return start;
  const touches = (centre) => centre + hookHeight / 2 > face.top - MARGIN && centre - hookHeight / 2 < face.bottom + MARGIN;
  if (!touches(start)) return start;
  const above = face.top - MARGIN - hookHeight / 2; // just above the face
  const below = face.bottom + MARGIN + hookHeight / 2; // just below it
  const options = [above, below].filter((centre) => centre >= lo - 1e-9 && centre <= hi + 1e-9);
  if (options.length === 0) return start; // no room either way (a face filling the frame): keep the wanted spot
  return options.reduce((best, c) => (Math.abs(c - wanted) < Math.abs(best - wanted) ? c : best));
}

// The hook block's height as a share of the video's height: its lines, plus the label box when the look has one.
export function hookHeightShare(block, height) {
  const padding = block.look.box ? (2 * block.look.box.paddingPercent) / 100 : 0;
  return (block.lines.length * 1.25 + padding) * (block.fontSize / height);
}

/*
  The moment of the clip that makes the best cover page: the speaker's face is on screen, big and in a tracked (not whole-picture) shot,
  and it is not the very first instant (a frame there is often a cut or a blur). The earlier of two close candidates wins, because the
  hook is about what the clip starts with. With no face anywhere, one second in. Returns seconds from the start of the clip.
*/
const COVER_EARLIEST = 0.5;
const COVER_LATEST_SHARE = 0.6; // only the first 60% of the clip is searched
export function pickCoverTime(plan, clipSeconds = 0) {
  const samples = (plan?.samples ?? []).filter((sample) => sample.face);
  const end = clipSeconds > 0 ? clipSeconds : (plan?.samples?.at(-1)?.t ?? 0);
  const inFit = (t) => (plan.fitSegments ?? []).some((segment) => t >= segment.start && t <= segment.end);
  const candidates = samples.filter((sample) => sample.t >= COVER_EARLIEST && sample.t <= Math.max(COVER_EARLIEST, end * COVER_LATEST_SHARE) && !inFit(sample.t));
  if (candidates.length === 0) return Math.min(1, Math.max(0, end / 2));
  const biggest = Math.max(...candidates.map((sample) => sample.face.height));
  return candidates.find((sample) => sample.face.height >= biggest * 0.9).t; // the earliest of the (nearly) biggest faces
}
