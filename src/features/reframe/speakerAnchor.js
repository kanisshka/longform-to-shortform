/*
  AI Reframe: where the real speaker is, found from the WHOLE video, not just one clip.

  The old rule was "the biggest face is the speaker". In a talk where big slides are shown with the speaker in a small box, a
  photo on a slide has a bigger face than the speaker, so the camera followed the photo (and a clip could show no speaker at all).
  The speaker, however, is the face that keeps coming back in the same place all through the video. A face on a slide changes
  with every slide. So we look at pictures from all over the video, find the place where a face turns up most often, and call that
  the speaker's place (the "anchor"). Inside a clip only faces near the anchor count as the speaker.

  If there is no such place (the speaker walks around the stage, or there are several equal speakers) there is no anchor, and the
  old rule is used. Only numbers go in and out here, so it is easy to test.
*/
const BIN_SHARE = 0.08; // pictures are divided into squares this wide (a share of the video's width) to see where faces gather
const MIN_SUPPORT = 0.4; // all the places together must hold a face in at least this share of all pictures, or there is no clear speaker place
const MIN_PLACE_SHARE = 0.12; // one place needs a face in at least this share of the pictures
const MAX_PLACES = 3;
const NEAR_SHARE = 0.1; // a face counts as "at the anchor" when it is this close (share of the video's width)...
const SIZE_RANGE = [0.5, 2]; // ...and between half and twice as big as the anchor's face

/*
  A talk is often filmed in more than one layout (the speaker on the whole stage picture, or in a small box beside the slides), so there can
  be up to MAX_PLACES places where the speaker turns up. A place needs a face in at least MIN_PLACE_SHARE of the pictures, and together the
  places must hold a face in at least MIN_SUPPORT of them.

  `pictures`: one entry per picture taken from the video: the list of faces found in it, each { cx, cy, height } in the video's pixels.
  Returns a list of { cx, cy, height, support }, or null when there is no clear speaker place.
*/
export function findAnchors(pictures, sourceWidth) {
  if (pictures.length === 0) return null;
  const bin = BIN_SHARE * sourceWidth;
  const cells = new Map(); // "column,row" -> number of pictures with a face there
  for (const faces of pictures) {
    const seen = new Set(faces.map((face) => `${Math.floor(face.cx / bin)},${Math.floor(face.cy / bin)}`));
    for (const key of seen) cells.set(key, (cells.get(key) ?? 0) + 1);
  }

  const ranked = [...cells.entries()].map(([key, count]) => ({ key, count })).sort((x, y) => y.count - x.count);
  const anchors = [];
  for (const { key, count } of ranked) {
    if (anchors.length === MAX_PLACES || count / pictures.length < MIN_PLACE_SHARE) break;
    const [column, row] = key.split(",").map(Number);
    const centre = { cx: (column + 0.5) * bin, cy: (row + 0.5) * bin };
    if (anchors.some((other) => Math.hypot(other.centre.cx - centre.cx, other.centre.cy - centre.cy) < 2.5 * bin)) continue; // the same place
    // The faces around that square (a speaker drifts a little), and their middle values.
    const around = pictures.flat().filter((face) => Math.hypot(face.cx - centre.cx, face.cy - centre.cy) <= 1.5 * bin);
    anchors.push({ centre, cx: median(around.map((face) => face.cx)), cy: median(around.map((face) => face.cy)), height: median(around.map((face) => face.height)), support: count / pictures.length });
  }
  if (anchors.reduce((sum, anchor) => sum + anchor.support, 0) < MIN_SUPPORT) return null;
  return anchors.map(({ cx, cy, height, support }) => ({ cx, cy, height, support }));
}

// Is this face at one of the speaker's places?
export function isAtAnchor(face, anchors, sourceWidth) {
  return anchors.some((anchor) => {
    const close = Math.hypot(face.cx - anchor.cx, face.cy - anchor.cy) <= NEAR_SHARE * sourceWidth;
    const ratio = face.height / anchor.height;
    return close && ratio >= SIZE_RANGE[0] && ratio <= SIZE_RANGE[1];
  });
}

function median(numbers) {
  const sorted = [...numbers].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}
