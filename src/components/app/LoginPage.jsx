'use client';
import { useState } from 'react';
import './app.css';
import Logo from './Logo';
import LoginStrip from './LoginStrip';

const MUSTARD = [0.89, 0.6, 0.13],
  BLUE = [0.05, 0.5, 0.74],
  TEAL = [0.08, 0.74, 0.65];

// onGoogle(mode) and onEmailLink(email, mode) come from the app. mode is 'login' or 'signup'.
// Either may return a promise. If it fails, the page says so and lets the person try again.
export default function LoginPage({ mode: start = 'login', onGoogle, onEmailLink, links = {}, helpEmail }) {
  const [mode, setMode] = useState(start);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [again, setAgain] = useState(false);
  const [kick, setKick] = useState(0);
  const login = mode === 'login';
  const tint = sent ? TEAL : login ? MUSTARD : BLUE;
  const push = () => setKick((k) => k + 1);
  const go = (next) => {
    setMode(next);
    setError('');
    push();
  };

  const google = async () => {
    setError('');
    setBusy(true);
    try {
      await onGoogle?.(mode);
    } catch (e) {
      setError(e?.message || 'Google sign-in didn’t work. Try again, or use your email.');
    }
    setBusy(false);
  };

  const send = async (e) => {
    e.preventDefault();
    const address = email.trim();
    if (!address) return setError('Enter your email first.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return setError('That email looks incomplete. Check it and try again.');
    setError('');
    setBusy(true);
    try {
      await onEmailLink?.(address, mode);
      setEmail(address);
      if (sent) setAgain(true);
      setSent(true);
      push();
    } catch (e) {
      setError(e?.message || 'We couldn’t send the link. Wait a minute and try again.');
    }
    setBusy(false);
  };

  return (
    <div className="ls-login page">
      <div
        className="side"
        style={{
          display: 'flex',
          flexDirection: 'column',
          minHeight: '100vh',
          boxSizing: 'border-box',
          padding: 'min(28px, 3.4vh) clamp(20px, 4vw, 60px)', // the min(…vh) spacings give way on a short window
        }}
      >
        <a
          href={links.landing ?? '/'}
          aria-label="longshort home"
          className="brand"
          style={{ alignSelf: 'flex-start', gap: '12px', fontSize: '23px' }}
        >
          <Logo width={32} xyz />
        </a>
        <main
          style={{
            flex: '1',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            width: '100%',
            maxWidth: '420px',
            margin: '0 auto',
            padding: '12px 0', // centred, so the space around it only matters when the window is short
          }}
        >
          {!sent && (
            <>
              <div>
                <div
                  role="group"
                  aria-label="Log in or sign up"
                  style={{ display: 'inline-flex', padding: '4px', borderRadius: '12px', background: '#1d1d21' }}
                >
                  {[
                    ['login', 'Log in'],
                    ['signup', 'Sign up'],
                  ].map(([id, label]) => (
                    <button key={id} type="button" className="tab" onClick={() => go(id)} aria-pressed={mode === id}>
                      {label}
                    </button>
                  ))}
                </div>
                <h1 className="title" style={{ marginTop: 'min(30px, 4.2vh)' }}>
                  {login ? 'Welcome back' : 'Join longshort'}
                </h1>
                <p className="lead" style={{ marginTop: '12px' }}>
                  {login ? 'Log in to get to your clips.' : 'Free for 3 videos a month. No password needed.'}
                </p>
                <button
                  type="button"
                  className="main btn full"
                  onClick={google}
                  disabled={busy}
                  style={{ marginTop: 'min(32px, 4.4vh)' }}
                >
                  Continue with Google
                </button>
                <div className="sub" style={{ margin: 'min(26px, 3.2vh) 0', display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <span className="rule" />
                  or
                  <span className="rule" />
                </div>
                <form onSubmit={send} noValidate>
                  <label htmlFor="email" style={{ display: 'block', fontSize: '15px', fontWeight: '500' }}>
                    Email
                  </label>
                  <input
                    id="email"
                    className="field"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setError('');
                    }}
                    aria-describedby="email-note"
                    style={{
                      marginTop: '8px',
                      width: '100%',
                      boxSizing: 'border-box',
                      minHeight: 'clamp(44px, 7.5vh, 54px)',
                      padding: '0 16px',
                      border: '1px solid #3a3a41',
                      borderRadius: '11px',
                      background: '#1d1d21',
                      color: '#fff',
                    }}
                  />
                  <p id="email-note" role="alert" className="alert">
                    {error}
                  </p>
                  <button type="submit" className="second btn full" disabled={busy} style={{ marginTop: '10px' }}>
                    {busy ? 'Sending' : 'Email me a sign-in link'}
                  </button>
                </form>
                <p className="sub" style={{ marginTop: 'min(24px, 3vh)' }}>
                  By continuing you agree to the <a href={links.terms ?? '/terms'}>Terms</a> and the{' '}
                  <a href={links.privacy ?? '/privacy'}>Privacy Policy</a>.
                </p>
              </div>
            </>
          )}
          {sent && (
            <>
              <div role="status">
                <h1 className="title">Check your inbox</h1>
                <p className="lead" style={{ marginTop: '14px', overflowWrap: 'anywhere' }}>
                  We sent a sign-in link to <span style={{ color: '#fff' }}>{email}</span>. If you can’t find it, look in spam.
                </p>
                {error && (
                  <p role="alert" className="alert" style={{ marginTop: '12px' }}>
                    {error}
                  </p>
                )}
                <div style={{ marginTop: '32px', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  <button
                    type="button"
                    className="second btn"
                    onClick={send}
                    disabled={busy}
                    style={{ minHeight: '50px', padding: '0 20px' }}
                  >
                    {busy ? 'Sending' : again ? 'Sent again' : 'Send it again'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSent(false);
                      setAgain(false);
                      push();
                    }}
                    style={{
                      minHeight: '50px',
                      padding: '0 14px',
                      border: '0',
                      background: 'none',
                      textDecoration: 'underline',
                      textDecorationColor: '#77777f',
                      textUnderlineOffset: '5px',
                    }}
                  >
                    Use another email
                  </button>
                </div>
              </div>
            </>
          )}
        </main>
        {helpEmail && (
          <p className="sub">
            Trouble signing in? Write to <a href={`mailto:${helpEmail}`}>{helpEmail}</a>
          </p>
        )}
      </div>
      <LoginStrip tint={tint} kick={kick} />
    </div>
  );
}
