import Link from "next/link";
import UpgradeButton from "@/components/app/UpgradeButton";
import { currentUser } from "@/features/auth/serverAuth";
import { accountFor, pricingPlans } from "@/features/plans/account";
import { keptFor, leftWords, minutesWords, offersFor } from "@/features/plans/planRules";

export const metadata = { title: "Settings — longshort.xyz" };

const Facts = ({ rows }) => (
  <dl className="facts">
    {rows.map(([name, value]) => (
      <div key={name}>
        <dt>{name}</dt>
        <dd>{value}</dd>
      </div>
    ))}
  </dl>
);

function signInWords(providers) {
  if (!providers.includes("google")) return "Email and password";
  return providers.includes("email") ? "Google, or email and password" : "Google";
}

// The person's account and plan. The sidebar, the title and "Log out" around it are drawn by ../layout.js.
export default async function SettingsPage() {
  const user = await currentUser();
  if (!user) return null; // proxy.js lets nobody here without signing in

  let account = null;
  let problem = null;
  try {
    account = await accountFor(user.id);
  } catch (error) {
    console.error("The plan could not be read:", error.message);
    problem = "We couldn't check your plan. Please try again.";
  }
  const plan = account?.plan;
  const canUpgrade = plan ? offersFor(await pricingPlans(), plan).length > 0 : false;

  return (
    <>
      <section className="block">
        <h2 className="head">Account</h2>
        <Facts rows={[...(user.name ? [["Name", user.name]] : []), ["Email", user.email], ["You sign in with", signInWords(user.providers)]]} />
      </section>

      {problem && (
        <p className="alert block" role="alert">
          {problem}
        </p>
      )}
      {plan && (
        <section className="block">
          <h2 className="head">Your plan</h2>
          <Facts
            rows={[
              ["Plan", plan.name],
              ["What’s left", leftWords(account).replace(/^./, (first) => first.toUpperCase())], // "No limits"
              ["Video length", `Up to ${minutesWords(plan.maxVideoMinutes)} each`],
              ["Shorts", plan.shortsText || `Up to ${plan.shortsPerVideo} shorts per video`],
              ["Videos are kept for", keptFor(plan.keepHours)],
              ["Our logo on shorts", plan.watermark ? "Yes" : "No"],
            ]}
          />
          {canUpgrade ? (
            <UpgradeButton />
          ) : (
            <Link href="/#pricing" className="second" style={{ display: "inline-flex", alignItems: "center", minHeight: "40px", marginTop: "12px", padding: "0 16px" }}>
              See all plans
            </Link>
          )}
        </section>
      )}
    </>
  );
}
