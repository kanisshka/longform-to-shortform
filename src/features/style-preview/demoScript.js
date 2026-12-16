/*
  The demo the home page plays to show how the caption and hook styles will look: a short vertical video of a person talking,
  with the words they say and when. The preview paints the chosen style over it, with the same drawing code as the final shorts.

  To change the demo: put the video in public/demo/demo.mp4 (vertical, muted is fine) and a still picture of it in
  public/demo/poster.jpg, then write what is said in `SPOKEN` with its real timing, and set `seconds` to its length.
  Until the video file exists, the page shows a plain coloured background instead (see PhonePreview.js).
*/
const SPOKEN = [
  ["Most people quit their business way too early.", 0.3, 3.0],
  ["Here is what I wish I knew.", 3.3, 5.6],
];

// Spreads the words of each sentence over its time, a longer word taking a little longer.
function toWords(sentences) {
  return sentences.flatMap(([text, from, to]) => {
    const words = text.split(" ");
    const weight = words.map((word) => word.length + 2);
    const total = weight.reduce((sum, each) => sum + each, 0);
    let cursor = from;
    return words.map((word, index) => {
      const start = cursor;
      cursor += ((to - from) * weight[index]) / total;
      return { start, end: cursor, text: word };
    });
  });
}

export const DEMO = {
  videoUrl: "/demo/demo.mp4",
  posterUrl: "/demo/poster.jpg",
  seconds: 6,
  hook: "Why most businesses fail early",
  words: toWords(SPOKEN),
};
