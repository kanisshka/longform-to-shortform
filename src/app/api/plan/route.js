import { currentUser } from "@/features/auth/serverAuth";
import { accountFor, choosePlan, PlanLimit, planTesting, pricingPlans } from "@/features/plans/account";
import { leftLine, offersFor, TRIAL } from "@/features/plans/planRules";

export const dynamic = "force-dynamic";

const signedOut = () => Response.json({ error: "Please log in again." }, { status: 401 });

// What the signed-in person may do now, as the sidebar and the pop-up need it.
async function planOf(user) {
  const [account, plans] = await Promise.all([accountFor(user.id), pricingPlans()]);
  const testing = planTesting();
  // while testing, every paid plan can be picked (and the one in use is shown as such); otherwise only a bigger one
  const offers = !account ? [] : testing ? plans.filter((plan) => plan.id !== TRIAL) : offersFor(plans, account.plan);
  // a trial that has not been touched, on an account that has not seen the welcome pop-up
  const firstTime = !user.welcomed && account?.plan.id === TRIAL && account.videosLeft === account.plan.videosEver;
  return Response.json(
    { account, line: account ? leftLine(account) : null, offers, testing, firstTime },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/*
  GET /api/plan
  { account: { plan, videosLeft, minutesLeft, working }, line: "Free trial · 1 free video", offers: [plan, ...], testing,
  firstTime }. The account and the line are null when plans are not set up (see features/plans).
*/
export async function GET() {
  const user = await currentUser();
  if (!user) return signedOut();
  try {
    return await planOf(user);
  } catch (error) {
    console.error("The plan could not be read:", error.message);
    return Response.json({ error: "We couldn't check your plan. Please try again." }, { status: 500 });
  }
}

// POST /api/plan { plan: "starter" }: take that plan without paying (testing only). Answers like GET.
export async function POST(request) {
  const user = await currentUser();
  if (!user) return signedOut();
  try {
    const { plan } = await request.json();
    await choosePlan(user.id, plan);
    return await planOf(user);
  } catch (error) {
    if (error instanceof PlanLimit) return Response.json({ error: error.message }, { status: 403 });
    console.error("The plan could not be changed:", error.message);
    return Response.json({ error: "We couldn't change your plan. Please try again." }, { status: 500 });
  }
}
