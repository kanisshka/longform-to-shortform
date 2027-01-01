import LogoMark from "../LogoMark";
import styles from "./Landing.module.css";

// The logo mark, then the product's name.
export default function Logo({ href = "#top" }) {
  return (
    <a className={styles.logo} href={href} aria-label="Clipscaler home">
      <LogoMark />
      <span className={styles.logoText}>Clipscaler</span>
    </a>
  );
}
