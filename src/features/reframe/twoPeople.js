/*
  AI Reframe, two people in one picture (a podcast: both in one wide shot, or side by side on a video call).
  A 9:16 window cut from such a picture shows one of them, or half of each. So the screen is split into two boxes,
  one person in each, with whoever is speaking on top. Only numbers go in and out here, so it is easy to test.
  (Who is speaking is judged from mouth movement, see mouthMovement.js.)
*/
import { isSpeakerFace } from "./cameraPath.js";

export const BOX_ASPECT = 720 / 640; // each box is half of the 720 x 1280 screen
const MIN_SIZE_RATIO = 0.5; // the smaller face is at least this share of the bigger one (a small photo on a wall is not a second person)
const MIN_APART = 0.2; // the two faces are at least this far apart (a share of the picture's width)
const FACE_SHARE_OF_BOX = 0.3; // a face fills about this much of its box's height...
const MIN_BOX_SHARE = 0.5; // ...but a box is never lower than this share of the picture, so it is not blown up until it blurs
const FACE_HEIGHT_IN_BOX = 0.42; // the face sits this far down from the top of its box
const MIN_STRETCH_SECONDS = 1.2; // inside one camera shot, a change shorter than this does not switch the layout
const MIN_HELD_SHARE = 0.8; // the boxes stand still, so both faces must stay in them in at least this share of the pictures
const SWITCH_SECONDS = 2; // the boxes swap only when the other person goes on speaking this long, not for a "yeah"
const WINDOW_SECONDS = 0.75; // who is speaking is judged from the movement this long before and after
const CLEARLY_MORE = 1.25; // ...and one mouth has to move this many times more than the other
const MAX_BAR_SHARE = 0.35; // more "black bar" than this is a dark picture, not a bar
const BLACK = 24; // a colour value below this (of 255) counts as black
const BLACK_SHARE = 0.9; // a line counts as black when this share of it is
const WRITING_SHARE = 0.07; // a bar may carry a line of writing (a name on a video call): this thin a break does not end it
const HEAD_HALF_WIDTH = 0.4; // a head reaches about this far to each side of the face's middle (a share of the face's height)

// The two people in one picture, the left one first. null when there is one person, three or more, or two too close to box apart.
export function findPair(faces, sourceWidth, sourceHeight) {
  const people = faces.filter((face) => isSpeakerFace(face, sourceWidth, sourceHeight)).sort((a, b) => b.height - a.height);
  const comparable = people.filter((face) => face.height >= MIN_SIZE_RATIO * people[0].height);
  if (comparable.length !== 2) return null;
  // Someone half outside the picture would get a box with half a head in it, so both heads have to be wholly inside.
  if (comparable.some((face) => face.cx < HEAD_HALF_WIDTH * face.height || face.cx > sourceWidth - HEAD_HALF_WIDTH * face.height)) return null;
  if (Math.abs(comparable[0].cx - comparable[1].cx) < MIN_APART * sourceWidth) return null;
  return comparable.sort((a, b) => a.cx - b.cx);
}

/*
  The stretches of the clip with two people, camera shot by camera shot. `samples`: { t, faces, bars } per picture looked at.
  Returns [{ start, end, pictures: [{ t, pair, bars }] }], the pictures being those in which both were found.
*/
export function findPairStretches({ samples, cuts = [], endTime, sourceWidth, sourceHeight }) {
  const edges = [0, ...cuts.filter((cut) => cut > 0 && cut < endTime), endTime];
  const stretches = [];
  for (let i = 0; i < edges.length - 1; i++) {
    const [start, end] = [edges[i], edges[i + 1]];
    const last = i === edges.length - 2;
    const inShot = samples
      .filter((sample) => sample.t >= start && (sample.t < end || last))
      .map((sample) => ({ t: sample.t, pair: findPair(sample.faces ?? [], sourceWidth, sourceHeight), bars: sample.bars }));
    if (inShot.length === 0) continue;

    const runs = []; // neighbouring pictures that agree: { two, from, pictures }
    for (const picture of inShot) {
      const two = picture.pair !== null;
      if (runs.at(-1)?.two !== two) runs.push({ two, from: runs.length === 0 ? start : picture.t, pictures: [] });
      runs.at(-1).pictures.push(picture);
    }
    const mostlyTwo = inShot.filter((picture) => picture.pair).length * 2 >= inShot.length;

    let open = null; // the stretch being built in this shot
    runs.forEach((run, r) => {
      const until = runs[r + 1]?.from ?? end;
      const two = until - run.from >= MIN_STRETCH_SECONDS ? run.two : mostlyTwo;
      if (!two) {
        open = null;
        return;
      }
      if (!open) stretches.push((open = { start: run.from, end: until, pictures: [] }));
      open.end = until;
      open.pictures.push(...run.pictures.filter((picture) => picture.pair));
    });
  }
  return stretches.filter((stretch) => stretch.pictures.length > 0);
}

/*
  The two boxes of a stretch: { left, right }, each { box: { x, y, width, height }, face: { cx, cy, width, height } } in the
  video's own pixels. A box stays on its own side of the line halfway between the two faces, so it never cuts through the
  other person's face, and inside `bars`-free picture. null when the two cannot be boxed (they move about too much).
*/
export function planBoxes(pictures, sourceWidth, sourceHeight) {
  const people = [0, 1].map((side) => {
    const faces = pictures.map((picture) => picture.pair[side]);
    const middle = (key) => median(faces.map((face) => face[key]));
    return { cx: middle("cx"), cy: middle("cy"), width: middle("width"), height: middle("height") };
  });
  const bar = (side) => median(pictures.map((picture) => picture.bars?.[side] ?? 0));
  const content = { left: bar("left"), top: bar("top"), right: sourceWidth - bar("right"), bottom: sourceHeight - bar("bottom") };
  const middle = (people[0].cx + people[1].cx) / 2;
  const sides = [
    [content.left, middle],
    [middle, content.right],
  ];

  // Both boxes are the same size, so the two people are shown at the same zoom.
  const wanted = Math.max(people[0].height, people[1].height) / FACE_SHARE_OF_BOX;
  let height = Math.min(Math.max(wanted, MIN_BOX_SHARE * sourceHeight), content.bottom - content.top);
  height = Math.min(height, Math.min(...sides.map(([from, to]) => to - from)) / BOX_ASPECT);
  const size = { width: even(height * BOX_ASPECT), height: even(height) };

  const boxes = people.map((face, side) => ({
    x: even(clamp(face.cx - size.width / 2, sides[side][0], sides[side][1] - size.width)),
    y: even(clamp(face.cy - FACE_HEIGHT_IN_BOX * size.height, content.top, content.bottom - size.height)),
    ...size,
  }));

  // The middle 80% of a face has to be inside its box.
  const holds = (box, face) =>
    Math.abs(face.cx - (box.x + box.width / 2)) + 0.4 * face.width <= box.width / 2 &&
    face.cy - 0.4 * face.height >= box.y &&
    face.cy + 0.4 * face.height <= box.y + box.height;
  const held = pictures.filter((picture) => holds(boxes[0], picture.pair[0]) && holds(boxes[1], picture.pair[1])).length;
  if (held < MIN_HELD_SHARE * pictures.length) return null;

  return { left: { box: boxes[0], face: people[0] }, right: { box: boxes[1], face: people[1] } };
}

/*
  Who is on top, and when. `frames`: { t, speaking, left, right } in time order: whether words are being said at time t, and how
  much each mouth moved. Returns [{ start, end, speaker: "left" | "right" }] covering start to end.
  The whole clip is known in advance, so the boxes swap when the other person starts, not two seconds late.
*/
export function findTurns(frames, { start, end }) {
  const winners = frames.map((frame) => {
    if (!frame.speaking) return null;
    const near = frames.filter((other) => other.speaking && Math.abs(other.t - frame.t) <= WINDOW_SECONDS);
    const sum = (side) => near.reduce((total, other) => total + other[side], 0);
    const [left, right] = [sum("left"), sum("right")];
    if (left > right * CLEARLY_MORE) return "left";
    if (right > left * CLEARLY_MORE) return "right";
    return null; // not clear: whoever is on top stays there
  });

  const turns = [];
  let speaker = winners.find((winner) => winner !== null) ?? "left";
  frames.forEach((frame, i) => {
    speaker = winners[i] ?? speaker;
    if (turns.at(-1)?.speaker !== speaker) turns.push({ start: turns.length === 0 ? start : frame.t, speaker });
  });
  if (turns.length === 0) turns.push({ start, speaker });
  turns.forEach((turn, i) => (turn.end = turns[i + 1]?.start ?? end));

  // Take out the shortest turn that is too short, join its neighbours, and look again.
  for (;;) {
    const short = turns.filter((turn) => turn.end - turn.start < SWITCH_SECONDS).sort((a, b) => a.end - a.start - (b.end - b.start))[0];
    if (!short || turns.length === 1) return turns;
    const i = turns.indexOf(short);
    if (i === 0) turns[1].start = short.start;
    else turns[i - 1].end = short.end;
    turns.splice(i, 1);
    for (let k = turns.length - 1; k > 0; k--) {
      if (turns[k].speaker !== turns[k - 1].speaker) continue;
      turns[k - 1].end = turns[k].end;
      turns.splice(k, 1);
    }
  }
}

/*
  Black bars around the picture (a video call often has them above and below). `bgr` is a square picture `size` pixels wide, 3 bytes a
  pixel, with the video in `area` { x, y, width, height }. Returns how wide the bars are inside that area: { top, bottom, left, right }.
*/
export function findBlackBars(bgr, size, area) {
  const dark = (x, y) => {
    const at = (y * size + x) * 3;
    return bgr[at] < BLACK && bgr[at + 1] < BLACK && bgr[at + 2] < BLACK;
  };
  const x0 = Math.ceil(area.x);
  const y0 = Math.ceil(area.y);
  const x1 = Math.floor(area.x + area.width) - 1;
  const y1 = Math.floor(area.y + area.height) - 1;
  // Is nearly all of this line of pixels black? `at` gives the pixel number i along it.
  const darkLine = (from, to, at) => {
    let black = 0;
    let all = 0;
    for (let i = from; i <= to; i += 3, all++) if (dark(...at(i))) black++;
    return black >= BLACK_SHARE * all;
  };
  const darkRow = (y) => darkLine(x0, x1, (x) => [x, y]);
  const darkColumn = (x) => darkLine(y0, y1, (y) => [x, y]);
  // From the edge inwards: the bar goes on as far as black lines keep coming.
  const count = (isDark, from, step, length) => {
    let bar = 0;
    for (let n = 0; n <= MAX_BAR_SHARE * length + 1 && n - bar <= WRITING_SHARE * length; n++) {
      if (isDark(from + n * step)) bar = n + 1;
    }
    return bar > MAX_BAR_SHARE * length ? 0 : bar;
  };
  return {
    top: count(darkRow, y0, 1, area.height),
    bottom: count(darkRow, y1, -1, area.height),
    left: count(darkColumn, x0, 1, area.width),
    right: count(darkColumn, x1, -1, area.width),
  };
}

// `stretches` with the parts covered by `taken` cut away. Both are lists of { start, end }.
export function subtractStretches(stretches, taken) {
  let left = stretches.map(({ start, end }) => ({ start, end }));
  for (const gone of taken) {
    left = left.flatMap(({ start, end }) =>
      [
        { start, end: Math.min(end, gone.start) },
        { start: Math.max(start, gone.end), end },
      ].filter((piece) => piece.end - piece.start > 0.001),
    );
  }
  return left;
}

function median(numbers) {
  const sorted = [...numbers].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

const clamp = (value, low, high) => Math.min(Math.max(value, low), high);
const even = (value) => Math.floor(value / 2) * 2;
