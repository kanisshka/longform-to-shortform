# Long video to short clips

Upload a long video, or paste its link. The app finds the moments most likely to work as short vertical clips (TikTok, Reels, Shorts), gives each one a title, a viral score and a hook line, and reframes it to 9:16.

The speech-to-text and the AI both run on Groq's free plan, so nothing heavy is installed on your computer.

## What you need

- **Node.js 22 or newer**
- **Your own free Groq key**, made at https://console.groq.com/keys (no card needed)
- **A free Supabase project** for signing in: every page except the public ones needs a login. Setting it up is described in [supabase/README.md](supabase/README.md).

Nothing else has to be installed. The first time the app starts it downloads its own FFmpeg and yt-dlp (about 100 MB) into `storage/tools`, so the first start takes a minute or two. yt-dlp keeps itself up to date.

## Which videos work

- A file (MP4, MOV, M4V, WebM or MKV, up to 4 GB) or a link from YouTube, Twitch, Kick, Google Drive, Dropbox, Loom, Rumble, Dailymotion, Wistia, Vidyard or Streamable.
- 1 minute to 2 hours long, with someone speaking. Anything else is refused when it is added, with the reason.

## Set up and run

```bash
git clone https://github.com/kanisshka/longform-to-shortform.git
cd longform-to-shortform
npm install
```

Copy `.env.example` to `.env.local` and put your keys in it:

```
GROQ_API_KEY=your-key-here
NEXT_PUBLIC_SUPABASE_URL=your-project-url
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
SUPABASE_SECRET_KEY=your-secret-key
```

`.env.local` stays on your computer (git ignores it). Do not share your key. Everyone who runs the app makes their own.

```bash
npm run dev
```

Open http://localhost:3000 and add a video. A few minutes long is enough to try it. Uploaded videos and results go to the `storage/` folder, which is not part of the repository, so use your own test video.

## Good to know

- **Windows is where it was built and tested.** Mac and Linux have not been tried yet. The hook text and the captions use free fonts shipped in the `fonts` folder (licences in `fonts/licenses`), so they look the same everywhere and no font has to be installed.
- **Free limits.** Groq's free plan caps how much audio and how many AI questions you get per hour and per day. When the AI limit is reached, the app keeps going with simple rules and says so on the page.
- **Clips are tightened.** Long pauses (over 0.7 s) and "um"/"uh" are cut out of each clip, so shorts move faster. This needs a video uploaded after word timestamps were added; older jobs are cut whole. Set `TIGHTEN_CLIPS=off` to turn it off.
- **Captions.** The final short gets word-by-word captions: the word being spoken is highlighted. They need a video uploaded after word timestamps were added (older jobs have none, so they get no captions). Set `CAPTIONS=off` to turn them off, or `CAPTION_STYLE` to `bold-highlight` (default), `word-pop`, `karaoke`, `highlight-box`, `clean-minimal`, `crisp-white`, `tall-white`, `blue-box`, `white-box` or `soft-shadow`.
- **Other settings** (language, AI model, speech model) are listed in `.env.example`.

## Tests

```bash
node --test
```

The tests use a fake Groq, so they need no key and use none of your free limit. They do run FFmpeg by name: have it on your PATH, or add the app's `storage/tools` folder to PATH.
