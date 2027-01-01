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
    } catch {
      setError('Google sign-in didn’t work. Try again, or use your email.');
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
    } catch {
      setError('We couldn’t send the link. Wait a minute and try again.');
    }
    setBusy(false);
  };

  return (
    <div
      className="ls-login page"
      style={{
        minHeight: '100vh',
        background: '#0e0e10',
        color: '#f4f3ef',
        fontFamily: "'Mona Sans', 'Helvetica Neue', Arial, sans-serif",
        fontSize: '17px',
        lineHeight: '1.5',
        overflowX: 'clip',
      }}
    >
      <div
        className="side"
        style={{
          display: 'flex',
          flexDirection: 'column',
          minHeight: '100vh',
          boxSizing: 'border-box',
          padding: '28px clamp(20px, 4vw, 60px)',
        }}
      >
        <a
          href={links.landing ?? '/'}
          aria-label="longshort home"
          style={{
            alignSelf: 'flex-start',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            minHeight: '44px',
            textDecoration: 'none',
            fontFamily: 'Archivo, sans-serif',
            fontSize: '23px',
          }}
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
            padding: '48px 0',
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
                  <button
                    type="button"
                    onClick={() => go('login')}
                    aria-pressed={login}
                    style={{
                      minHeight: '44px',
                      padding: '0 20px',
                      border: '0',
                      borderRadius: '9px',
                      fontSize: '15px',
                      fontWeight: '500',
                      background: login ? '#f4f3ef' : 'transparent',
                      color: login ? '#111113' : '#fff',
                    }}
                  >
                    Log in
                  </button>
                  <button
                    type="button"
                    onClick={() => go('signup')}
                    aria-pressed={!login}
                    style={{
                      minHeight: '44px',
                      padding: '0 20px',
                      border: '0',
                      borderRadius: '9px',
                      fontSize: '15px',
                      fontWeight: '500',
                      background: login ? 'transparent' : '#f4f3ef',
                      color: login ? '#fff' : '#111113',
                    }}
                  >
                    Sign up
                  </button>
                </div>
                <h1
                  style={{
                    marginTop: '30px',
                    fontSize: 'clamp(38px, 3.6vw, 52px)',
                    lineHeight: '1.02',
                    fontWeight: '500',
                    fontStretch: '108%',
                    letterSpacing: '-.035em',
                  }}
                >
                  {login ? 'Welcome back' : 'Join longshort'}
                </h1>
                <p style={{ marginTop: '12px', color: '#b9b9bf' }}>
                  {login ? 'Log in to get to your clips.' : 'Free for 3 videos a month. No password needed.'}
                </p>
                <button
                  type="button"
                  className="main"
                  onClick={google}
                  disabled={busy}
                  style={{
                    marginTop: '32px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '100%',
                    border: 0,
                    minHeight: '54px',
                    borderRadius: '11px',
                    fontWeight: '600',
                  }}
                >
                  Continue with Google
                </button>
                <div
                  style={{
                    margin: '26px 0',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '16px',
                    fontSize: '15px',
                    color: '#a3a3aa',
                  }}
                >
                  <span style={{ flex: '1', height: '1px', background: '#2a2a2f' }} />
                  or
                  <span style={{ flex: '1', height: '1px', background: '#2a2a2f' }} />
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
                      minHeight: '54px',
                      padding: '0 16px',
                      border: '1px solid #3a3a41',
                      borderRadius: '11px',
                      background: '#1d1d21',
                      color: '#fff',
                    }}
                  />
                  <p id="email-note" role="alert" style={{ fontSize: '15px', color: '#ffb4a0', minHeight: '0' }}>
                    {error}
                  </p>
                  <button
                    type="submit"
                    className="second"
                    disabled={busy}
                    style={{
                      marginTop: '10px',
                      width: '100%',
                      minHeight: '54px',
                      border: '0',
                      borderRadius: '11px',
                      fontWeight: '600',
                    }}
                  >
                    {busy ? 'Sending' : 'Email me a sign-in link'}
                  </button>
                </form>
                <p style={{ marginTop: '24px', fontSize: '15px', color: '#a3a3aa' }}>
                  By continuing you agree to the <a href={links.terms ?? '/terms'}>Terms</a> and the{' '}
                  <a href={links.privacy ?? '/privacy'}>Privacy Policy</a>.
                </p>
              </div>
            </>
          )}
          {sent && (
            <>
              <div role="status">
                <h1
                  style={{
                    fontSize: 'clamp(38px, 3.6vw, 52px)',
                    lineHeight: '1.02',
                    fontWeight: '500',
                    fontStretch: '108%',
                    letterSpacing: '-.035em',
                  }}
                >
                  Check your inbox
                </h1>
                <p style={{ marginTop: '14px', color: '#b9b9bf', overflowWrap: 'anywhere' }}>
                  We sent a sign-in link to <span style={{ color: '#fff' }}>{email}</span>. If you can’t find it, look in spam.
                </p>
                {error && (
                  <p role="alert" style={{ marginTop: '12px', fontSize: '15px', color: '#ffb4a0' }}>
                    {error}
                  </p>
                )}
                <div style={{ marginTop: '32px', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  <button
                    type="button"
                    className="second"
                    onClick={send}
                    disabled={busy}
                    style={{ minHeight: '50px', padding: '0 20px', border: '0', borderRadius: '11px', fontWeight: '600' }}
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
          <p style={{ fontSize: '15px', color: '#a3a3aa' }}>
            Trouble signing in? Write to <a href={`mailto:${helpEmail}`}>{helpEmail}</a>
          </p>
        )}
      </div>
      <LoginStrip tint={tint} kick={kick} />
    </div>
  );
}
