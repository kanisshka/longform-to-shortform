import styles from "./DashboardHeader.module.css";

export default function DashboardHeader() {
  return (
    <header className={styles.header}>
      <h1 className={styles.title}>Turn your videos into engaging content.</h1>
      <p className={styles.description}>
        Choose a tool and transform your video with AI-powered features.
      </p>
    </header>
  );
}
