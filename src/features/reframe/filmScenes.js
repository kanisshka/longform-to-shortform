/*
  AI Reframe: a movie trailer (or any film clip) played inside a video. It has black strips above and below, and it was framed on
  purpose, often with a person at each end, so it is shown whole instead of being cut down to one face. Strips that the video has
  most of the time are the video's own and mean nothing. Only numbers go in and out here, so it is easy to test.
*/
const MIN_STRIP = 0.05; // a film's strips are at least this share of the picture's height (a film 2.4 times as wide as it is high: 0.13)
const MIN_PICTURES = 3; // at least this many pictures in a row (1 second), so one dark picture does not count

// The share of the picture's height taken by each strip. A film has them above and below alike, so it is the smaller of the two:
// a dark sky or a dark desk alone does not count. `bars` as findBlackBars gives them, `height` in the same units.
export function stripShare(bars, height) {
  return Math.min(bars.top, bars.bottom) / height;
}

// The strips the video itself has, from the strip shares of pictures of the whole video: only a fifth of them are below it.
export function usualStrip(shares) {
  const sorted = [...shares].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length * 0.2)] ?? 0;
}

/*
  Takes the faces out of the pictures of a film clip, so nobody is followed there, no boxes are made and the whole picture is
  shown. `samples`: { t, bars, face, faces, closeUp } per picture looked at, `usual`: see usualStrip, `changes`: [{ t, score }],
  every change of picture in the clip. Returns the times where film clips start and end, to be treated like cuts.
*/
export function markFilmScenes(samples, { usual, changes, sourceHeight }) {
  const edges = [];
  let from = null; // the first picture of the film clip we are in
  for (let i = 0; i <= samples.length; i++) {
    if (i < samples.length && stripShare(samples[i].bars, sourceHeight) - usual >= MIN_STRIP) {
      from ??= i;
      continue;
    }
    if (from !== null && i - from >= MIN_PICTURES) {
      for (const sample of samples.slice(from, i)) Object.assign(sample, { face: null, faces: [], closeUp: false });
      if (from > 0) edges.push(edgeBetween(samples[from - 1].t, samples[from].t, changes));
      if (i < samples.length) edges.push(edgeBetween(samples[i - 1].t, samples[i].t, changes));
    }
    from = null;
  }
  return edges;
}

// The moment between two pictures at which one gives way to the other: the biggest change there, or the second picture's own
// time when there is none (a slow fade).
function edgeBetween(before, after, changes) {
  const inside = changes.filter(({ t }) => t > before && t <= after);
  return inside.length === 0 ? after : inside.reduce((best, change) => (change.score > best.score ? change : best)).t;
}
