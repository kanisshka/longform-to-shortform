import { analyzeClips } from "../viral-score/computeViralScores.js";
import { readJobJson, writeJobJson } from "./jobStorage.js";

/*
  Step 6, full round: score the clips of the openings the quick round judged. The AI is not used here.

  1. The quick round (openings.json) judged the openings that could matter (see judgeOpenings.js).
  2. Every clip that starts there gets its viral score (0 to 100, see features/viral-score):
     half from its opening's hook score, which the quick round already gave, and half from five
     things measured in the clip (length, speaking pace, voice energy, dead air, curiosity cues).
     It is the same number the page shows later, so the clips are chosen by what the user sees.
  3. The scores are saved as ratings.json in the job folder.

  Before 2026-12-10 the AI also scored every one of these clips on three more questions, which took
  about 9 seconds a clip. Those scores came out almost the same for every clip (8s and 9s), so they
  separated nothing, and the clips' hooks and measured signals do the ranking now.

  onProgress({ done, total }) is called after each clip, so a screen can show progress.
*/
export async function rateClips(jobId, { onProgress } = {}) {
  const { candidates } = await readJobJson(jobId, "candidates.json");
  const { openings } = await readJobJson(jobId, "openings.json");

  const openingByStart = new Map(openings.map((opening) => [opening.start, opening]));
  const clipsToRate = candidates
    .filter(({ start }) => openingByStart.has(start))
    .map(({ start, end }) => {
      const { score, by } = openingByStart.get(start);
      // `hookBy` is only there when simple rules gave the score because the AI was not available (see withoutAI.js).
      // It travels with the clip, so the page can say so.
      return { start, end, hook: score, ...(by ? { hookBy: by } : {}) };
    });

  const analyzed = await analyzeClips(jobId, clipsToRate, { onProgress });
  const ratings = clipsToRate.map((clip, index) => ({ ...clip, viralScore: analyzed[index].score }));

  const result = { ratings };
  await writeJobJson(jobId, "ratings.json", result);
  return result;
}
