"use client";

import { usePathname, useRouter } from "next/navigation";
import styles from "./Shell.module.css";

// A way back on every page except Home. It steps back in the browser history; if this page was opened directly
// (a new tab, a reload with no history), it goes to Home instead of leaving the app.
export default function BackButton() {
  const pathname = usePathname();
  const router = useRouter();
  if (pathname === "/dashboard") return null;

  function goBack() {
    if (window.history.length > 1) {
      // Going back shows the page as it was when it was left. Ask for it again once it is on screen, so a new video or title shows.
      window.addEventListener("popstate", () => router.refresh(), { once: true });
      router.back();
    } else router.push("/dashboard");
  }

  return (
    <button type="button" className={styles.back} onClick={goBack}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M19 12H5M11 6l-6 6 6 6" />
      </svg>
      Back
    </button>
  );
}
