import HelpButton from "@/components/app/HelpButton";
import ToolSidebar from "@/components/app/ToolSidebar";
import BackButton from "@/components/dashboard-home/BackButton";
import styles from "@/components/dashboard-home/Shell.module.css";
import { loginFontClass } from "@/components/login/loginFonts";

export const metadata = { title: "longshort.xyz" };

// The frame of the tool's own pages (create, results): Home's sidebar, and the page beside it. Home and My clips have their own
// (app/(dashboard)). proxy.js is what keeps others out.
export default function DashboardLayout({ children }) {
  return (
    <div className={`${styles.shell} ${loginFontClass}`}>
      <ToolSidebar />
      <main className={styles.main}>
        <BackButton />
        {children}
      </main>
      <HelpButton />
    </div>
  );
}
