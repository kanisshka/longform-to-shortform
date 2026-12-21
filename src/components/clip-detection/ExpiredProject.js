import Link from "next/link";
import styles from "./ExpiredProject.module.css";

// The page of a free-trial project after its 24 hours: the video and its shorts were deleted to save room, so there is nothing to show.
export default function ExpiredProject() {
  return (
    <section className={styles.card} aria-labelledby="expired-heading">
      <span className={styles.badge}>Expired</span>
      <h2 id="expired-heading" className={styles.heading}>
        This project has expired
      </h2>
      <p className={styles.text}>Free trial projects are deleted after 24 hours, so this video and its shorts are gone. Add the video again to make new shorts.</p>
      <Link className={styles.button} href="/dashboard">
        Add a video
      </Link>
    </section>
  );
}
