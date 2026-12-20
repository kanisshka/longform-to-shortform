import styles from "./Landing.module.css";

// The longshort.xyz mark: a wide bar (the long video) and an orange tall bar (the short), then the name with "long" stretched and "short" squeezed.
export default function Logo({ href = "#top" }) {
  return (
    <a className={styles.logo} href={href} aria-label="longshort.xyz home">
      <svg width="30" height="26" viewBox="0 0 30 26" fill="none" aria-hidden="true">
        <rect x="1.5" y="7" width="21" height="12" rx="3" stroke="#ececE8" strokeWidth="2" />
        <rect x="17" y="3" width="10.5" height="19" rx="2.5" fill="#ec7652" />
      </svg>
      <span className={styles.logoText}>
        <span className={styles.wide}>long</span>
        <span className={styles.narrow}>short</span>
        <span className={styles.tld}>.xyz</span>
      </span>
    </a>
  );
}
