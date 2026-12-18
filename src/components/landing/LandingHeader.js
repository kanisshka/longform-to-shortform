import Link from "next/link";
import Logo from "./Logo";
import styles from "./Landing.module.css";

export default function LandingHeader() {
  return (
    <header className={styles.header}>
      <div className={styles.headerInner}>
        <Logo />
        <nav className={styles.nav} aria-label="Main">
          <a href="#how">How it works</a>
          <a href="#features">Features</a>
          <a href="#captions">Captions</a>
          <a href="#pricing">Pricing</a>
          <a href="#faq">FAQ</a>
        </nav>
        <div className={styles.headerActions}>
          <Link className={styles.loginLink} href="/login">
            Log in
          </Link>
          <Link className={styles.startButton} href="/create">
            Start clipping
          </Link>
        </div>
      </div>
    </header>
  );
}
