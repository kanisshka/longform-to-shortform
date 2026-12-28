import BackButton from "@/components/dashboard-home/BackButton";
import SideNav from "@/components/dashboard-home/SideNav";
import styles from "@/components/dashboard-home/Shell.module.css";
import { loginFontClass } from "@/components/login/loginFonts";

export const metadata = { title: "longshort.xyz" };

// The frame of the tool's own pages (create, results): the sidebar, and the page beside it. Home and My clips have their own
// (app/(dashboard)).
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
