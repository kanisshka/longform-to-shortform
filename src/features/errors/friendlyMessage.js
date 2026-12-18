/*
  Plain-language messages for the people using the product.

  What really went wrong ("ffmpeg was not found", "Groq replied 429", a stack trace...) is for us: it stays on the server, in the
  log and in the job's files. It is never sent to the page. Everything that goes to the page goes through friendlyMessage() first.

  The rules:
  - Short, plain words anybody understands. No tool names (FFmpeg, Groq, JSON, API), no settings, no file names.
  - Say what happened, and what the person can do next ("Please try again", "Try a different file").
  - A message nobody planned for is never shown as it is: it becomes a safe general sentence (see `fallbackFor`), so a new
    technical error can never leak onto the page by accident.
  - An error made on purpose for the user (userFacing = true, see LinkError) is already plain and is passed on unchanged.

  No imports, so it can be used anywhere on the server.
*/
const TRY_AGAIN = "Please try again.";

// What to say for a step we have nothing better for. `stage` is the key of the step that failed, when it is known.
const FALLBACK_BY_STAGE = {
  extracting: "We couldn't read your video. Please try again, or use a different file.",
  transcribing: "We couldn't turn the speech in your video into text. Please try again in a moment.",
  finding: "We couldn't finish finding the best moments. Please try again.",
  rating: "We couldn't finish finding the best moments. Please try again.",
  analyzing: "We couldn't finish finding the best moments. Please try again.",
  shorts: "We couldn't make all of your shorts. Please try again.",
};
const DEFAULT_FALLBACK = `Something went wrong on our side. ${TRY_AGAIN}`;

// The first pattern that matches the real message gives the sentence the person sees. The order matters: the ones a person can
// fix themselves come first, and the general ones last.
const KNOWN = [
  [/no speech was found/i, "We couldn't hear anyone speaking in this video. Try a video where someone is talking."],
  [/no sound|nothing to transcribe/i, "This video has no sound, so we can't find the best moments in it. Try a video where someone is speaking."],
  [/no video track|could not be read as a video|length of this video|sound could not be read|no pictures could be taken/i, "We couldn't read this video. Try a different file (MP4 works best)."],
  [/server stopped|interrupted/i, `This was interrupted before it finished. ${TRY_AGAIN}`],
  [/no clips were found/i, "We couldn't find any good moments in this video. Try a longer video, or one with more speaking."],
  [/upload incomplete|enospc|disk full|writing|could not be saved/i, `We couldn't save your video. ${TRY_AGAIN}`],
  [/api[_ ]key|unauthorized|forbidden|\b401\b|\b403\b|not on your key/i, "Our smart tools aren't available right now. Please try again in a little while."],
  [/ffmpeg|ffprobe|libopus|yt-dlp|onnx|face detection|caption_style|\.env/i, "Our video tools aren't working right now. Please try again later."],
  [/limit|too many|\b429\b|wait \d+/i, "We're very busy right now. Please wait a minute and try again."],
  [/could not reach|network|fetch failed|econn|enotfound|timed out|timeout|connection|offline/i, "We couldn't connect. Please check your internet connection and try again."],
  [/answer|valid json|scores|segments|usable|json/i, `We got an answer we couldn't use. ${TRY_AGAIN}`],
  [/groq|api key|unauthorized|forbidden|\b401\b|\b403\b|model/i, "Our smart tools aren't available right now. Please try again in a little while."],
  [/does not exist|not found|no clip number|invalid job id/i, "We couldn't find that. Please refresh the page and try again."],
];

/*
  The sentence to show for `error` (an Error or plain text). `stage` (optional) is the step that failed, used for the general sentence.
*/
export function friendlyMessage(error, { stage } = {}) {
  if (error?.userFacing === true) return error.message;
  const raw = typeof error === "string" ? error : (error?.message ?? "");
  const known = KNOWN.find(([pattern]) => pattern.test(raw));
  return known ? known[1] : (FALLBACK_BY_STAGE[stage] ?? DEFAULT_FALLBACK);
}

// What to say when the page itself could not talk to the server (the app is off, or the internet is down).
export const CANNOT_CONNECT = "We couldn't connect. Please check your internet connection and try again.";
