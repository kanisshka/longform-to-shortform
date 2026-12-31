import { currentUser } from "@/features/auth/serverAuth";
import { accountFor, pricingPlans } from "@/features/plans/account";
import { leftLine, offersFor } from "@/features/plans/planRules";

export const dynamic = "force-dynamic";

/*
  GET /api/plan
  What the signed-in person may do now, and the plans they can move up to:
  { account: { plan, videosLeft, minutesLeft, working }, line: "Free trial · 1 video left", offers: [plan, ...] }.
  The account and the line are null when plans are not set up (see features/plans).
*/
export async function GET() {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Please log in again." }, { status: 401 });

  try {
    const [account, plans] = await Promise.all([accountFor(user.id), pricingPlans()]);
    return Response.json(
      { account, line: account ? leftLine(account) : null, offers: account ? offersFor(plans, account.plan) : [] },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("The plan could not be read:", error.message);
    return Response.json({ error: "We couldn't check your plan. Please try again." }, { status: 500 });
  }
}
