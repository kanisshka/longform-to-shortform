import Logo from "./Logo";
import styles from "./Landing.module.css";

export default function LandingFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.wrap}>
        <div className={styles.footerTop}>
          <div className={styles.footerBrand}>
            <Logo />
            <p>Turns long videos into captioned, scored shorts for TikTok, Reels and Shorts.</p>
          </div>
          <div className={styles.footerColumns}>
            <nav className={styles.footerNav} aria-label="Product">
              <span>Product</span>
              <a href="#how">How it works</a>
              <a href="#features">Features</a>
              <a href="#captions">Caption styles</a>
              <a href="#pricing">Pricing</a>
            </nav>
            <nav className={styles.footerNav} aria-label="Company">
              <span>Company</span>
              <a href="#">About</a>
              <a href="#">Contact</a>
            </nav>
            <nav className={styles.footerNav} aria-label="Legal">
              <span>Legal</span>
              <a href="#">Privacy</a>
              <a href="#">Terms</a>
            </nav>
          </div>
        </div>
        <div className={styles.copyright}>© 2026 longshort.xyz</div>
      </div>
    </footer>
  );
}
