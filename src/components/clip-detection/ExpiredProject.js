import Link from "next/link";
import styles from "./ExpiredProject.module.css";

// The page of a project whose time is over: the video and its shorts were deleted to save room, so there is nothing to show.
export default function ExpiredProject() {
  return (
    <section className={styles.card} aria-labelledby="expired-heading">
      <span className={styles.badge}>Expired</span>
      <h2 id="expired-heading" className={styles.heading}>
        This project has expired
      </h2>
      <p className={styles.text}>Videos are kept for a limited time, and this one’s time is over. The video and its shorts are gone.</p>
      <Link className={styles.button} href="/dashboard">
        Add a video
      </Link>
    </section>
  );
}
