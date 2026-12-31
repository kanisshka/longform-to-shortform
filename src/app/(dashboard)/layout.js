import DashboardView from "@/components/app/DashboardView";
import { getDashboard } from "@/features/dashboard/listVideos";

export const dynamic = "force-dynamic"; // always read the videos as they are now

// Home and My clips are one screen. It lives here, so it stays in place (the sidebar, a half-typed link) while the address
// changes between /dashboard and /videos.
export default async function DashboardLayout({ children }) {
  return (
    <>
      <DashboardView initial={await getDashboard()} />
      {children}
    </>
  );
}
