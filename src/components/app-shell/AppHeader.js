import Link from "next/link";
import Logo from "@/components/landing/Logo";
import styles from "./AppHeader.module.css";

// The bar on top of the tool's pages: the same logo as the landing page (it goes home), and a link back to the landing page.
export default function AppHeader() {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Logo href="/" />
        <Link className={styles.home} href="/dashboard">
          Dashboard
        </Link>
      </div>
    </header>
  );
}
