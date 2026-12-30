import { currentUser } from "@/features/auth/serverAuth";
import { accountFor } from "@/features/plans/account";
import { leftLine } from "@/features/plans/planRules";

export const dynamic = "force-dynamic";

/*
  GET /api/plan
  What the signed-in person may do now: { account: { plan, videosLeft, minutesLeft }, line: "Free trial · 1 video left" }.
  Both are null when plans are not set up (see features/plans).
*/
export async function GET() {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Please log in again." }, { status: 401 });

  try {
    const account = await accountFor(user.id);
    return Response.json({ account, line: account ? leftLine(account) : null }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("The plan could not be read:", error.message);
    return Response.json({ error: "We couldn't check your plan. Please try again." }, { status: 500 });
  }
}
