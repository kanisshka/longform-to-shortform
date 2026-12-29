import DashboardView from "@/components/app/DashboardView";
import { serverSupabase } from "@/features/auth/serverAuth";
import { getDashboard } from "@/features/dashboard/listVideos";
import { videoIdsOf } from "@/features/library/ownership";

export const dynamic = "force-dynamic"; // always read the videos as they are now

// Home and My clips are one screen. It lives here, so it stays in place (the sidebar, a half-typed link) while the address
// changes between /dashboard and /videos.
export default async function DashboardLayout({ children }) {
  const mine = await videoIdsOf(await serverSupabase());
  return (
    <>
      <DashboardView initial={await getDashboard(mine)} />
      {children}
    </>
  );
}
