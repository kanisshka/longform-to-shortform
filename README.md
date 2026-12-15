# Long video to short clips

Upload a long video. The app finds the moments most likely to work as short vertical clips (TikTok, Reels, Shorts), gives each one a title, a viral score and a hook line, and reframes it to 9:16.

The speech-to-text and the AI both run on Groq's free plan, so nothing heavy is installed on your computer.

## What you need

- **Node.js 22 or newer**
- **FFmpeg** (the full build, with `ffprobe`, `libx264` and `libopus`) on your PATH. Check with `ffmpeg -version`.
- **yt-dlp**, only for pasting YouTube links (uploading a file works without it). Install it with `winget install yt-dlp` on Windows, `brew install yt-dlp` on Mac, or `pipx install yt-dlp` on Linux. Check with `yt-dlp --version`.
- **Your own free Groq key**, made at https://console.groq.com/keys (no card needed)

## Set up and run

```bash
git clone https://github.com/kanisshka/longform-to-shortform.git
cd longform-to-shortform
npm install
```

Copy `.env.example` to `.env.local` and put your key in it:

```
GROQ_API_KEY=your-key-here
```

`.env.local` stays on your computer (git ignores it). Do not share your key. Everyone who runs the app makes their own.

```bash
npm run dev
```

Open http://localhost:3000 and upload a video. A few minutes long is enough to try it. Uploaded videos and results go to the `storage/` folder, which is not part of the repository, so use your own test video.

## Good to know

- **Windows is where it was built and tested.** Mac and Linux have not been tried yet. The hook text and the captions use free fonts shipped in the `fonts` folder (licences in `fonts/licenses`), so they look the same everywhere and no font has to be installed.
- **Free limits.** Groq's free plan caps how much audio and how many AI questions you get per hour and per day. When the AI limit is reached, the app keeps going with simple rules and says so on the page.
- **Clips are tightened.** Long pauses (over 0.7 s) and "um"/"uh" are cut out of each clip, so shorts move faster. This needs a video uploaded after word timestamps were added; older jobs are cut whole. Set `TIGHTEN_CLIPS=off` to turn it off.
- **Captions.** The final short gets word-by-word captions: the word being spoken is highlighted. They need a video uploaded after word timestamps were added (older jobs have none, so they get no captions). Set `CAPTIONS=off` to turn them off, or `CAPTION_STYLE` to `bold-highlight` (default), `word-pop`, `karaoke`, `highlight-box` or `clean-minimal`.
- **Other settings** (language, AI model, speech model) are listed in `.env.example`.

## Tests

```bash
node --test
```

The tests use a fake Groq, so they need no key and use none of your free limit.
