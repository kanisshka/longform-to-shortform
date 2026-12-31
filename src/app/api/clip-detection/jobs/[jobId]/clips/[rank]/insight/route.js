import { after } from "next/server";
import { friendlyMessage } from "@/features/errors/friendlyMessage";
import { explainClip } from "@/features/clip-insight/explainClip";
import { clipNotFound, findClip } from "@/features/hook-overlay/findClip";
import { recordVideo } from "@/features/library/record";

/*
  GET /api/clip-detection/jobs/<jobId>/clips/<rank>/insight
      "Why this short": { score, title, seconds, hookText, verdict, hook, middle, ending, engaging, improve, source }, where hook, middle
      and ending are { rating: "strong" | "ok" | "weak", text }. The first call asks the AI (a few seconds) and saves the answer; later
      calls read it back, until the hook of the short changes.
*/
export async function GET(_request, { params }) {
  const clip = await findClip(params);
  if (!clip) return clipNotFound();
  try {
    const insight = await explainClip(clip.jobId, clip.rank);
    after(() => recordVideo(clip.jobId));
    return Response.json(insight);
  } catch (error) {
    console.error("Request failed:", error);
    return Response.json({ error: friendlyMessage(error) }, { status: 500 });
  }
}
