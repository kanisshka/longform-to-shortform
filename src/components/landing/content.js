// Every word, photo path, price and style on the landing page lives here.
// Photos are placeholders: replace the files in public/clipscaler, keep the same names and shapes.
const IMG = '/clipscaler/';

export const SHORT = {
  red: IMG + 'short-red-jumper.webp',
  laugh: IMG + 'short-laugh.webp',
  braids: IMG + 'short-braids.webp',
  beanie: IMG + 'short-beanie.webp',
  pink: IMG + 'short-pink-wall.webp',
  auburn: IMG + 'short-auburn.webp',
  desk: IMG + 'short-desk.webp',
};
export const WIDE = {
  red: IMG + 'wide-red-jumper.webp',
  laugh: IMG + 'wide-laugh.webp',
  braids: IMG + 'wide-braids.webp',
  beanie: IMG + 'wide-beanie.webp',
};
export const REEL_FRAMES = IMG + 'reel-frames.webp';
export const MOMENTS = [
  {
    f: 'red',
    at: '04:12',
    len: '38 sec',
    x: '8%',
    tint: '#e3a12b',
    words: 'Wait, you can just ask?',
    alt: 'A woman in a red jumper in front of a mustard wall',
  },
  {
    f: 'laugh',
    at: '17:45',
    len: '24 sec',
    x: '34%',
    tint: '#3aa5dc',
    words: 'It actually worked',
    alt: 'Someone laughing with their hood up against a blue wall',
  },
  {
    f: 'braids',
    at: '31:08',
    len: '41 sec',
    x: '60%',
    tint: '#22c7b2',
    words: 'Post it before you’re ready',
    alt: 'A smiling woman with long braids in front of a teal wall',
  },
  {
    f: 'beanie',
    at: '46:30',
    len: '33 sec',
    x: '89%',
    tint: '#f3c63b',
    words: 'Nobody talks about this part',
    alt: 'A man in a yellow beanie, thinking',
  },
];
// The captions on this page are the app's own styles (captionLook.js): `caption` and `id` name one. Only the text size is the page's.
// The reel's size is in pixels of its 540 px wide picture.
export const REEL = [
  { src: SHORT.red, color: [0.89, 0.6, 0.13], words: 'wait, you can just ask?', caption: 'bold-highlight', size: 60 },
  { src: SHORT.laugh, color: [0.05, 0.5, 0.74], words: 'it actually worked', caption: 'word-pop', size: 78 },
  { src: SHORT.braids, color: [0.08, 0.74, 0.65], words: 'post it before you’re ready', caption: 'blue-box', size: 54 },
  { src: SHORT.pink, color: [0.9, 0.42, 0.8], words: 'nobody talks about this part', caption: 'karaoke', size: 54 },
];
export const STYLES = [
  { id: 'bold-highlight', f: 'braids', pos: '50% 20%', size: '11.55cqw', text: 'Post less, grow faster' }, // at 11.6 "grow faster" is 0.1 px too wide on Windows
  { id: 'word-pop', f: 'laugh', pos: '50% 60%', size: '15.5cqw', text: 'It actually worked' },
  { id: 'karaoke', f: 'desk', pos: '50% 50%', size: '10.6cqw', text: 'So the trick is to start' },
  { id: 'highlight-box', f: 'pink', pos: '50% 40%', size: '10.6cqw', text: 'Here’s how we priced it' },
  { id: 'clean-minimal', f: 'auburn', pos: '50% 50%', size: '9cqw', text: 'Most of it is showing up' },
];
export const SPEECH = [
  ['So'],
  ['um', 0.6],
  ['the thing nobody tells you is'],
  ['uh', 0.5],
  ['you can'],
  ['like', 0.4],
  ['just'],
  ['[pause]', 1.2],
  ['start.'],
];
export const CUTS = SPEECH.map((x, i) => (x[1] ? i : -1)).filter((i) => i >= 0);
// `style`: the headline style (hookStylePresets.js) the example is drawn in
export const HOOKS = [
  { text: 'I almost didn’t post this', style: 'yellow-pop' },
  { text: 'Nobody tells you what year one feels like', style: 'white-card' },
  { text: 'This took me nine tries to say', style: 'red-alert' },
];
export const TITLE = 'The part of year one nobody puts in the highlight reel';
export const PICKS = [1, 6, 9, 14, 20];

// Frames shown in the contact sheet, by position in reel-frames.webp (4 across, 3 down)
export const SHEET = [0, 0, 7, 7, 8, 9, 1, 1, 9, 2, 2, 10, 3, 7, 3, 11, 8, 8, 5, 5, 4, 4, 10, 6];

// How each paid plan's card is coloured, by its id. What a plan costs and allows comes from the plans table (features/plans).
export const PLAN_LOOKS = {
  starter: { bg: '#0e0e10', ink: '#f4f3ef', btn: '#2a2a2f', btnInk: '#fff' },
  creator: { tick: '#141210', bg: '#e3a12b', ink: '#141210', btn: '#141210', btnInk: '#fff' },
  studio: { bg: '#0e0e10', ink: '#f4f3ef', btn: '#2a2a2f', btnInk: '#fff' },
};

export const EVERY_PLAN = [
  'Links from YouTube, Google Drive, Twitch, Loom and more, or uploads up to 4 GB',
  'Vertical 9:16 shorts that follow the speaker',
  '15 caption styles, and you can correct any word',
  'Three hooks for every short, in 8 styles',
  'Long pauses and ums cut out',
  'A score for every short, and why it was picked',
  'Download one short or all of them',
  'English videos',
];

export const FAQS = [
  { q: 'What kind of videos work best?', a: 'Videos where someone talks: interviews, podcasts, lessons and reviews.' },
  {
    q: 'Which files and links can I use?',
    a: 'Paste a video link, or upload an MP4, MOV, M4V, WebM or MKV file up to 4 GB. Use videos you own or have permission to edit.',
  },
  { q: 'How long are the clips?', a: '15 to 60 seconds.' },
  { q: 'Can I change the hook?', a: 'Yes. Every clip comes with three hooks, and you choose the one you like.' },
  { q: 'Can I turn captions off?', a: 'Yes. Choose None under caption style.' },
  { q: 'Does it cut filler words?', a: 'Yes. Ums, uhs and long pauses are cut out of every short.' },
  { q: 'Which languages does it understand?', a: 'English.' },
];
