"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import styles from "./Shell.module.css";

const Icon = ({ children }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

const Small = ({ children }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

// Only pages that exist are listed. Collapsed, the name of each shows when the pointer rests on its icon; open, it sits beside it.
const ITEMS = [
  { label: "Home", href: "/dashboard", icon: <Icon><path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" /></Icon> },
  { label: "My clips", href: "/videos", icon: <Icon><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M10 9.5l5 2.5-5 2.5z" /></Icon> },
  { label: "Favorites", href: "/favorites", icon: <Icon><path d="M12 20c-5-3.2-8.5-6.4-8.5-10.6A4.4 4.4 0 0 1 12 7.3a4.4 4.4 0 0 1 8.5 2.1C20.500 13.6 17 16.8 12 20z" /></Icon> },
];

// The logo mark and the open/close button on top (the logo goes to the landing page), then Home, My clips and Favorites, and Settings at the bottom.
export default function SideNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(true); // the bar always starts open: icons with their names. The toggle collapses it for this visit only
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsRef = useRef(null);

  function toggle() {
    setOpen((value) => !value);
  }

  // The settings card closes with Escape or a click anywhere else.
  useEffect(() => {
    if (!settingsOpen) return;
    const onKey = (event) => event.key === "Escape" && setSettingsOpen(false);
    const onClick = (event) => !settingsRef.current?.contains(event.target) && setSettingsOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [settingsOpen]);

  // There are no accounts yet, so signing out only leaves the dashboard for the landing page.
  function signOut() {
    setSettingsOpen(false);
    router.push("/");
  }

  const toggleLabel = open ? "Close sidebar" : "Open sidebar";

  return (
    <aside className={styles.side} data-open={open}>
      <div className={styles.sideInner}>
      <div className={styles.top}>
        <Link className={styles.brand} href="/" aria-label="longshort.xyz home">
          <svg width="30" height="26" viewBox="0 0 30 26" fill="none" aria-hidden="true">
            <rect x="1.5" y="7" width="21" height="12" rx="3" stroke="#ececE8" strokeWidth="2" />
            <rect x="17" y="3" width="10.5" height="19" rx="2.5" fill="#ec7652" />
          </svg>
        </Link>
        <button type="button" className={`${styles.navItem} ${styles.toggle} ${styles.hasTip}`} aria-label={toggleLabel} aria-expanded={open} onClick={toggle}>
          <Icon>
            <rect x="3" y="4" width="18" height="16" rx="3" />
            <path d="M9.5 4v16" />
          </Icon>
          <span className={styles.tip} aria-hidden="true">
            {toggleLabel}
          </span>
        </button>
      </div>

      <nav aria-label="Dashboard">
        <ul className={styles.nav}>
          {ITEMS.map((item) => {
            const current = item.href === pathname;
            return (
              <li key={item.label}>
                <Link className={`${styles.navItem} ${styles.hasTip}`} href={item.href} aria-label={item.label} aria-current={current ? "page" : undefined} data-current={current}>
                  {item.icon}
                  <span className={styles.label}>{item.label}</span>
                  <span className={styles.tip} aria-hidden="true">
                    {item.label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Settings sits at the very bottom of the bar, apart from the pages */}
      <div className={styles.settingsItem} ref={settingsRef}>
        {settingsOpen && (
          <div className={styles.settings} role="dialog" aria-label="Settings">
            <p className={styles.settingsTitle}>Account</p>
            <div className={styles.account}>
              <span className={styles.accountIcon} aria-hidden="true">
                <Small>
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21a8 8 0 0 1 16 0" />
                </Small>
              </span>
              <span>
                <strong>Your account</strong>
                <small>Signed in</small>
              </span>
            </div>
            <div className={styles.menuLine} aria-hidden="true" />
            <button type="button" className={styles.menuItem} onClick={signOut}>
              <Small>
                <path d="M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4M16 8l4 4-4 4M20 12H10" />
              </Small>
              Logout
            </button>
          </div>
        )}
        <button
          type="button"
          className={`${styles.navItem} ${styles.hasTip}`}
          aria-label="Settings"
          aria-haspopup="dialog"
          aria-expanded={settingsOpen}
          onClick={() => setSettingsOpen((value) => !value)}
        >
          <Icon>
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
          </Icon>
          <span className={styles.label}>Settings</span>
          {!settingsOpen && (
            <span className={styles.tip} aria-hidden="true">
              Settings
            </span>
          )}
        </button>
      </div>
      </div>
    </aside>
  );
}
