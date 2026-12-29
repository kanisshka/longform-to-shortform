import { serverSupabase } from "@/features/auth/serverAuth";
import { getDashboard } from "@/features/dashboard/listVideos";
import { videoIdsOf } from "@/features/library/ownership";

export const dynamic = "force-dynamic";

/*
  GET /api/dashboard
  What the dashboard shows: each video with its finished shorts, and the progress of the one being worked on (see listVideos.js).
  The page asks this again every few seconds while something is being worked on.
*/
export async function GET() {
  try {
    return Response.json(await getDashboard(await videoIdsOf(await serverSupabase())), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("The dashboard could not be read:", error); // the real reason stays here
    return Response.json({ error: "We couldn't load your videos. Please try again." }, { status: 500 });
  }
}
