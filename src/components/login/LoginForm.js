"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Logo from "@/components/landing/Logo";
import styles from "./Login.module.css";

const NOT_YET = "Signing in isn't switched on yet. You can use longshort without an account for now.";

const MailIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="5" width="18" height="14" rx="2.5" />
    <path d="M4 7l8 6 8-6" />
  </svg>
);

/*
  The left side of the login page: Google or an emailed sign-in link. There is no password.
  The sign-in itself is not built yet (no account system exists), so every button says so in plain words instead of pretending.
*/
export default function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [mode, setMode] = useState("signin");
  const isNew = mode === "signup";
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
        <div className={styles.tabs} role="tablist" aria-label="Sign in or sign up">
          {[
            ["signin", "Log in"],
            ["signup", "Sign up"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={mode === id}
              className={styles.tab}
              onClick={() => {
                setMode(id);
                setMessage({ tone: "info", text: "" });
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <h1 className={styles.title}>{isNew ? "Create your account" : "Welcome back"}</h1>

        <div className={styles.buttons}>
          {/* Temporary preview: there is no real Google sign-in yet, so this just opens the dashboard for checking. */}
          <button type="button" className={styles.primary} onClick={() => router.push("/dashboard")}>
            Continue with Google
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
            {isNew ? "Email me a sign-up link" : "Email me a sign-in link"}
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
        Trouble signing in? Write to <a href="mailto:ritikagotwal@gmail.com">ritikagotwal@gmail.com</a>
      </p>
    </div>
  );
}
