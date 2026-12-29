import HelpButton from "@/components/app/HelpButton";
import BackButton from "@/components/dashboard-home/BackButton";
import SideNav from "@/components/dashboard-home/SideNav";
import styles from "@/components/dashboard-home/Shell.module.css";
import { loginFontClass } from "@/components/login/loginFonts";
import { currentUser } from "@/features/auth/serverAuth";

export const metadata = { title: "longshort.xyz" };

// The frame of the tool's own pages (create, results): the sidebar, and the page beside it. Home and My clips have their own
// (app/(dashboard)).
export default async function DashboardLayout({ children }) {
  const user = await currentUser(); // only to show who is signed in; proxy.js is what keeps others out
  return (
    <div className={`${styles.shell} ${loginFontClass}`}>
      <SideNav email={user?.email} />
      <main className={styles.main}>
        <BackButton />
        {children}
      </main>
      <HelpButton />
    </div>
  );
}
