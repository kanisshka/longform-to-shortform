/*
  The demo the create page and the landing page play to show how the caption and hook styles will look: a short vertical video of a
  person talking, with the words they say and when. The preview paints the chosen style over it, with the same drawing code as the
  final shorts.

  TEMPORARY: this is the first 8 seconds of one of our own test shorts (the Emma Watson "In the Bag" interview). It is copyrighted,
  so replace it with our own non-copyrighted footage before going public.

  To change the demo: put the video in public/demo/demo.mp4 (vertical, muted is fine) and a still picture of it in public/demo/poster.jpg,
  then replace `WORDS` with the words said and when (seconds from the start of the video), and set `seconds` to its length.
  Until the video file exists, the page shows a plain coloured background instead (see PhonePreview.js).
*/
const WORDS = [
  { start: 0.2, end: 0.62, text: "actually" },
  { start: 0.62, end: 0.9, text: "like" },
  { start: 0.9, end: 1.7, text: "reading" },
  { start: 1.7, end: 2.24, text: "physical" },
  { start: 2.24, end: 2.54, text: "books" },
  { start: 2.54, end: 2.62, text: "the" },
  { start: 2.62, end: 2.7, text: "but" },
  { start: 2.7, end: 3.16, text: "most," },
  { start: 3.2, end: 3.42, text: "I've" },
  { start: 3.42, end: 4.02, text: "relented" },
  { start: 4.02, end: 4.62, text: "recently" },
  { start: 4.62, end: 4.94, text: "and" },
  { start: 4.94, end: 5.12, text: "got" },
  { start: 5.12, end: 5.46, text: "myself" },
  { start: 5.46, end: 5.58, text: "a" },
  { start: 5.58, end: 5.96, text: "Kindle," },
  { start: 6.04, end: 6.22, text: "which" },
  { start: 6.22, end: 6.42, text: "I" },
  { start: 6.42, end: 6.82, text: "decided" },
  { start: 6.82, end: 6.98, text: "to" },
  { start: 6.98, end: 7.54, text: "decorate." },
];

export const DEMO = {
  videoUrl: "/demo/demo.mp4",
  posterUrl: "/demo/poster.jpg",
  // The cover page of the demo: a still with room around the head, and where the face is in it (shares of the picture).
  coverUrl: "/demo/cover.jpg",
  coverFaces: [{ left: 0.43, right: 0.71, top: 0.29, bottom: 0.51 }],
  seconds: 8,
  hook: "Most people ignore the notes inside books",
  words: WORDS,
};
