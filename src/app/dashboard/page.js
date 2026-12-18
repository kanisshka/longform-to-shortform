import DashboardHome from "@/components/dashboard-home/DashboardHome";
import { getDashboard } from "@/features/dashboard/listVideos";

export const dynamic = "force-dynamic"; // always read the videos as they are now

export default async function DashboardPage() {
  return <DashboardHome initial={await getDashboard()} />;
}
