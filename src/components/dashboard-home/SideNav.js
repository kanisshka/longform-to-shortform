"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Logo from "@/components/landing/Logo";
import styles from "./Shell.module.css";

const Icon = ({ children }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

// `href` is missing for pages that are not built yet: they are shown, but cannot be opened, and say "Soon".
const ITEMS = [
  { label: "Home", href: "/dashboard", icon: <Icon><path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" /></Icon> },
  { label: "Videos", icon: <Icon><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M10 9.5l5 2.5-5 2.5z" /></Icon> },
  { label: "Clips", icon: <Icon><rect x="7" y="3" width="10" height="18" rx="2.5" /><path d="M11 8.5l3 1.5-3 1.5z" /></Icon> },
  { label: "This week", icon: <Icon><rect x="4" y="5" width="16" height="15" rx="2.5" /><path d="M4 10h16M9 3v4M15 3v4" /></Icon> },
  { label: "Styles", href: "/caption-styles", icon: <Icon><path d="M6 19L12 5l6 14M8.5 14h7" /></Icon> },
];

export default function SideNav() {
  const pathname = usePathname();
  return (
    <aside className={styles.side}>
      <div className={styles.brand}>
        <Logo href="/" />
      </div>

      <nav aria-label="Dashboard">
        <ul className={styles.nav}>
          {ITEMS.map((item) => {
            const current = item.href === pathname;
            return (
              <li key={item.label}>
                {item.href ? (
                  <Link className={styles.navItem} href={item.href} aria-current={current ? "page" : undefined} data-current={current}>
                    {item.icon}
                    {item.label}
                  </Link>
                ) : (
                  <span className={styles.navItem} aria-disabled="true" data-soon="true">
                    {item.icon}
                    {item.label}
                    <span className={styles.soon}>Soon</span>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      <div className={styles.sideFoot}>
        <Link className={styles.signIn} href="/login">
          <span className={styles.avatar} aria-hidden="true">
            ?
          </span>
          <span>
            <strong>Sign in</strong>
            <small>to keep your clips</small>
          </span>
        </Link>
      </div>
    </aside>
  );
}
