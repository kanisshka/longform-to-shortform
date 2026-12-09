import DashboardHeader from "@/components/dashboard/DashboardHeader";
import FeatureGrid from "@/components/dashboard/FeatureGrid";
import VideoInput from "@/components/dashboard/VideoInput";
import styles from "./page.module.css";

export default function DashboardPage() {
  return (
    <main className={styles.page}>
      <div className={styles.hero}>
        <DashboardHeader />
        <VideoInput />
      </div>
      <FeatureGrid />
    </main>
  );
}
