import BackButton from "@/components/dashboard-home/BackButton";
import SideNav from "@/components/dashboard-home/SideNav";
import styles from "@/components/dashboard-home/Shell.module.css";
import { loginFontClass } from "@/components/login/loginFonts";

export const metadata = { title: "Home — longshort.xyz" };

// The frame of every signed-in page (dashboard, create, results, styles): the sidebar, and the page beside it.
export default function DashboardLayout({ children }) {
  return (
    <div className={`${styles.shell} ${loginFontClass}`}>
      <SideNav />
      <main className={styles.main}>
        <BackButton />
        {children}
      </main>
    </div>
  );
}
