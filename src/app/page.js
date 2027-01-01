import HomePage from "@/components/landing/HomePage";
import { pricingPlans } from "@/features/plans/account";

// The page is made once and served to everyone; it is made again at most once a minute, so a plan changed in Supabase shows.
export const revalidate = 60;

export default async function Page() {
  return <HomePage plans={await pricingPlans()} />;
}
