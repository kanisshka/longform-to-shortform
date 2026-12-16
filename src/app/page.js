import DashboardHeader from "@/components/dashboard/DashboardHeader";
import FeatureGrid from "@/components/dashboard/FeatureGrid";
import CreateShorts from "@/components/create-shorts/CreateShorts";
import styles from "./page.module.css";

export default function DashboardPage() {
  return (
    <main className={styles.page}>
      <div className={styles.hero}>
        <DashboardHeader />
        <CreateShorts />
      </div>
      <FeatureGrid />
    </main>
  );
}
