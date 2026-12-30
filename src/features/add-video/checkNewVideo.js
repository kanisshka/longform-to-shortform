import { rm } from "node:fs/promises";
import path from "node:path";
import { friendlyMessage } from "../errors/friendlyMessage.js";
import { extractAudio, readVideoDuration } from "../viral-clip-detection/extractAudio.js";
import { getJobFolder, readJobJson } from "../viral-clip-detection/jobStorage.js";
import { countWords, listenToSamples, NoSpeechError, transcribeAudio } from "../viral-clip-detection/transcribeAudio.js";
import { lengthProblem } from "./videoRules.js";

export const NO_VOICE = "No voice detected. We couldn't hear anyone speaking in this video, so we can't make shorts from it.";
const MIN_WORDS = 10; // fewer spoken words than this is "nobody is speaking"

// A video we do not accept. Its message is a plain sentence for the user.
export class RejectedVideo extends Error {
  userFacing = true;
}

/*
  Looks at a video that was just added (uploaded or downloaded from a link), before it is accepted:
  1. it must be a video with sound, between 1 minute and 2 hours long, and no longer than the person's plan allows,
  2. someone must be speaking in it.
  A video that fails is deleted, and a RejectedVideo says why.
*/
export async function checkNewVideo(jobId, { hearSpeech = someoneSpeaks, planProblem = () => null } = {}) {
  try {
    const job = await readJobJson(jobId, "job.json");
    const seconds = await readVideoDuration(path.join(getJobFolder(jobId), job.videoFileName)).catch((error) => {
      throw new RejectedVideo(friendlyMessage(error, { stage: "extracting" }));
    });
    const problem = lengthProblem(seconds) ?? planProblem(seconds);
    if (problem) throw new RejectedVideo(problem);

    await extractAudio(jobId); // kept: finding the clips starts from this file
    if (!(await hearSpeech(jobId))) throw new RejectedVideo(NO_VOICE);
  } catch (error) {
    await rm(getJobFolder(jobId), { recursive: true, force: true });
    throw error;
  }
}

// Is anyone speaking? When the speech service cannot be asked right now, the video is accepted: finding the clips checks again.
export async function someoneSpeaks(jobId) {
  try {
    const samples = await listenToSamples(jobId, MIN_WORDS);
    if (samples.words >= MIN_WORDS) return true;
    if (samples.heardEverything) return false;
    // Nothing in the samples: listen to the whole video before saying no. (What it hears is kept for later.)
    const transcript = await transcribeAudio(jobId, { maxWaitSeconds: 0 });
    return countWords(transcript.segments) >= MIN_WORDS;
  } catch (error) {
    if (error instanceof NoSpeechError) return false;
    console.warn("Could not check the video for speech, so it is accepted:", error.message);
    return true;
  }
}
