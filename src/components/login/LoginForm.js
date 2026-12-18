"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Logo from "@/components/landing/Logo";
import styles from "./Login.module.css";

const NOT_YET = "Signing in isn't switched on yet. You can use longshort without an account for now.";

const KeyIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="7.5" cy="15.5" r="3.5" />
    <path d="M10 13l9-9M16 7l3 3M14 9l2 2" />
  </svg>
);
const MailIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="5" width="18" height="14" rx="2.5" />
    <path d="M4 7l8 6 8-6" />
  </svg>
);

/*
  The left side of the login page: Google, passkey, or an emailed sign-in link. There is no password.
  The sign-in itself is not built yet (no account system exists), so every button says so in plain words instead of pretending.
*/
export default function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState({ tone: "info", text: "" });

  function handleEmail(event) {
    event.preventDefault();
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
    setMessage(valid ? { tone: "info", text: NOT_YET } : { tone: "error", text: "Please enter a valid email address, like you@example.com." });
  }

  return (
    <div className={styles.formSide}>
      <Logo href="/" />

      <div className={styles.formBody}>
        <h1 className={styles.title}>Sign in to keep your clips.</h1>
        <p className={styles.lead}>New here? The same buttons create your account. There is no password to remember.</p>

        <div className={styles.buttons}>
          {/* Temporary preview: there is no real Google sign-in yet, so this just opens the dashboard for checking. */}
          <button type="button" className={styles.primary} onClick={() => router.push("/dashboard")}>
            Continue with Google
          </button>
          <button type="button" className={styles.outline} onClick={() => setMessage({ tone: "info", text: NOT_YET })}>
            <KeyIcon />
            Use a passkey
          </button>
        </div>

        <div className={styles.or} aria-hidden="true">
          <span />
          <span>OR</span>
          <span />
        </div>

        <form className={styles.emailForm} onSubmit={handleEmail} noValidate>
          <label htmlFor="login-email" className={styles.label}>
            Email
          </label>
          <input
            id="login-email"
            className={styles.input}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setMessage({ tone: "info", text: "" });
            }}
            aria-describedby="login-message"
          />
          <button type="submit" className={styles.outline}>
            <MailIcon />
            Email me a sign-in link
          </button>
        </form>

        <p id="login-message" className={styles.message} data-tone={message.tone} role={message.tone === "error" ? "alert" : "status"}>
          {message.text}
        </p>

        <p className={styles.terms}>
          By continuing you agree to the <a href="#">Terms</a> and the <a href="#">Privacy Policy</a>.
        </p>
      </div>

      <p className={styles.help}>
        Trouble signing in? Write to <code>[SUPPORT EMAIL]</code>
      </p>
    </div>
  );
}
