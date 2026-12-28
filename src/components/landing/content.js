// Every word, photo path, price and style on the landing page lives here.
// Photos are placeholders: replace the files in public/longshort, keep the same names and shapes.
const IMG = '/longshort/';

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
const REEL_STYLE = {
  bold: { font: '900 SZpx Montserrat', size: 60, upper: 1, hot: '#ffe14a', pop: 0.1, line: 0 },
  pop: { font: "400 SZpx 'Luckiest Guy'", size: 78, upper: 1, hot: '#4dffa0', pop: 0.16, tilt: -0.05, line: 10 },
  box: { font: '800 SZpx Montserrat', size: 54, hot: '#fff', box: '#f0306f', pop: 0.04, line: 0 },
  karaoke: { font: '800 SZpx Montserrat', size: 54, hot: '#ff9a3d', fill: 1, pop: 0, line: 0 },
};
export const REEL = [
  { src: SHORT.red, color: [0.89, 0.6, 0.13], words: 'wait, you can just ask?', style: REEL_STYLE.bold },
  { src: SHORT.laugh, color: [0.05, 0.5, 0.74], words: 'it actually worked', style: REEL_STYLE.pop },
  { src: SHORT.braids, color: [0.08, 0.74, 0.65], words: 'post it before you’re ready', style: REEL_STYLE.box },
  { src: SHORT.pink, color: [0.9, 0.42, 0.8], words: 'nobody talks about this part', style: REEL_STYLE.karaoke },
];
const SH = '0 2px 12px rgba(0,0,0,.65)';
export const STYLES = [
  {
    name: 'Bold Highlight',
    use: 'Talks, advice, business and education clips',
    f: 'braids',
    pos: '50% 20%',
    font: 'Montserrat, sans-serif',
    weight: 900,
    size: '11.55cqw', // at 11.6 "grow faster" is 0.1 px too wide on Windows and wraps to a third line
    upper: 'uppercase',
    shadow: SH,
    hot: '#ffe14a',
    text: 'Post less, grow faster',
  },
  {
    name: 'Word Pop',
    use: 'Fast, loud entertainment and storytime clips',
    f: 'laugh',
    pos: '50% 60%',
    font: "'Luckiest Guy', Montserrat, sans-serif",
    weight: 400,
    size: '15.5cqw',
    upper: 'uppercase',
    shadow: '0 3px 0 #000, 0 0 2px #000, 0 2px 14px rgba(0,0,0,.6)',
    hot: '#4dffa0',
    s: 'scale(1.12) rotate(-3deg)',
    text: 'It actually worked',
  },
  {
    name: 'Karaoke',
    use: 'Almost anything, the safe all-round pick',
    f: 'desk',
    pos: '50% 50%',
    font: 'Montserrat, sans-serif',
    weight: 800,
    size: '10.6cqw',
    upper: 'none',
    shadow: SH,
    hot: '#ff9a3d',
    fill: true,
    text: 'So the trick is to start',
  },
  {
    name: 'Highlight Box',
    use: 'Interviews, tutorials and explainers',
    f: 'pink',
    pos: '50% 40%',
    font: 'Montserrat, sans-serif',
    weight: 800,
    size: '10.6cqw',
    upper: 'none',
    shadow: SH,
    hot: '#fff',
    box: '#d61f5c',
    text: 'Here’s how we priced it',
  },
  {
    name: 'Clean Minimal',
    use: 'Calm, premium, lifestyle and educational clips',
    f: 'auburn',
    pos: '50% 50%',
    font: "'Mona Sans', sans-serif",
    weight: 500,
    size: '9cqw',
    upper: 'none',
    shadow: '0 1px 12px rgba(0,0,0,.8)',
    hot: '#fff',
    dim: 'rgba(255,255,255,.72)',
    text: 'Most of it is showing up',
  },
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
export const HOOKS = ['I almost didn’t post this', 'Nobody tells you what year one feels like', 'This took me nine tries to say'];
export const TITLES = [
  'The part of year one nobody puts in the highlight reel',
  'What I wish someone had told me before I started',
  'Nine tries, one honest answer about starting out',
];
export const PICKS = [1, 6, 9, 14, 20];

// Frames shown in the contact sheet, by position in reel-frames.webp (4 across, 3 down)
export const SHEET = [0, 0, 7, 7, 8, 9, 1, 1, 9, 2, 2, 10, 3, 7, 3, 11, 8, 8, 5, 5, 4, 4, 10, 6];

export const PLANS = [
  {
    name: 'Free',
    bg: '#0e0e10',
    ink: '#f4f3ef',
    btn: '#2a2a2f',
    btnInk: '#fff',
    price: '$0',
    bill: 'Free forever',
    cta: 'Start free',
    has: ['3 videos a month', 'Shorts with captions', 'Three hooks per clip', 'Download in 9:16'],
  },
  {
    name: 'Creator',
    bg: '#e3a12b',
    ink: '#141210',
    btn: '#141210',
    btnInk: '#fff',
    yearly: '$15',
    price: '$19',
    cta: 'Choose Creator',
    has: [
      '30 videos a month',
      'Ten caption styles',
      'Three hooks per clip',
      'Follows the speaker in 9:16',
      'Pauses and ums cut out',
    ],
  },
  {
    name: 'Studio',
    bg: '#0e0e10',
    ink: '#f4f3ef',
    btn: '#2a2a2f',
    btnInk: '#fff',
    yearly: '$39',
    price: '$49',
    cta: 'Choose Studio',
    has: [
      '100 videos a month',
      'Ten caption styles',
      'Three hooks per clip',
      'Follows the speaker in 9:16',
      'Pauses and ums cut out',
      'Uploads up to 4 GB',
    ],
  },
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
  { q: 'Does it cut filler words?', a: 'Yes, on Creator and Studio. Ums, uhs and long pauses are cut out of every short.' },
  { q: 'Which languages does it understand?', a: 'English.' },
];
