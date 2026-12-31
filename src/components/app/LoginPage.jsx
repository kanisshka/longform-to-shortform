'use client';
import { useEffect, useState } from 'react';
import './app.css';
import HelpButton from './HelpButton';
import Logo from './Logo';
import LoginStrip from './LoginStrip';

const MUSTARD = [0.89, 0.6, 0.13],
  BLUE = [0.05, 0.5, 0.74],
  TEAL = [0.08, 0.74, 0.65];

const MIN_PASSWORD = 8; // the same number as in Supabase's Email settings

const SCREENS = {
  login: { title: 'Welcome back', lead: 'Log in to get to your clips.', action: 'Log in', working: 'Logging in' },
  signup: { title: 'Join longshort', lead: 'Your first video is free. No credit card needed.', action: 'Create account', working: 'Creating your account' },
  forgot: { title: 'Reset your password', lead: 'We’ll email you a link to set a new one.', action: 'Send reset link', working: 'Sending' },
  new: { title: 'Choose a new password', lead: `Use at least ${MIN_PASSWORD} characters.`, action: 'Save password', working: 'Saving' },
};

function Field({ id, label, side, children, ...input }) {
  return (
    <div className="entry">
      <div className="entry-head">
        <label htmlFor={id}>{label}</label>
        {side}
      </div>
      <div className="entry-box">
        <input id={id} className="field" aria-describedby="form-note" {...input} />
        {children}
      </div>
    </div>
  );
}

/*
  The actions come from the app (LoginView.jsx). Each may return a promise; if it fails, its message is shown and the person can
  try again. onSignUp answers true when the person is signed in at once, false when a link was emailed instead.
  mode is 'login', 'signup' or 'new' (choosing a new password after a reset link). problem is shown when the page opens.
*/
export default function LoginPage({
  mode: start = 'login',
  problem = '',
  onGoogle,
  onLogin,
  onSignUp,
  onReset,
  onResend,
  onNewPassword,
  links = {},
}) {
  const [mode, setMode] = useState(start);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [reveal, setReveal] = useState(false);
  const [error, setError] = useState('');
  // why the person arrived here. Kept apart from the form's errors: typing, or a browser filling the fields in, must not wipe it
  const [notice, setNotice] = useState(problem);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(''); // '', 'signup' or 'reset': which link was just emailed
  const [again, setAgain] = useState(false);
  const [kick, setKick] = useState(0);
  const social = mode === 'login' || mode === 'signup';
  const screen = SCREENS[mode];
  const tint = sent ? TEAL : mode === 'signup' ? BLUE : MUSTARD;
  const push = () => setKick((k) => k + 1);
  const go = (next) => {
    setMode(next);
    setError('');
    setNotice('');
    setPassword('');
    setReveal(false);
    push();
  };

  // coming back with the browser's Back button (from Google's page) can show this page as it was left, buttons greyed out
  useEffect(() => {
    const back = (event) => event.persisted && setBusy(false);
    window.addEventListener('pageshow', back);
    return () => window.removeEventListener('pageshow', back);
  }, []);

  // Runs one action. After a success the buttons stay off when the page is about to be left.
  const attempt = async (work, { stays } = {}) => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await work();
      if (stays) setBusy(false);
    } catch (e) {
      setError(e?.message || 'That didn’t work. Try again.');
      setBusy(false);
    }
  };

  const showSent = (kind) => {
    setSent(kind);
    setAgain(false);
    setBusy(false);
    push();
  };

  const submit = (event) => {
    event.preventDefault();
    const address = email.trim();
    if (mode !== 'new') {
      if (!address) return setError('Enter your email first.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return setError('That email looks incomplete. Check it and try again.');
    }
    if (mode !== 'forgot' && !password) return setError('Enter your password.');
    if ((mode === 'signup' || mode === 'new') && password.length < MIN_PASSWORD) return setError(`Use at least ${MIN_PASSWORD} characters.`);
    setEmail(address);
    attempt(async () => {
      if (mode === 'login') await onLogin?.(address, password);
      if (mode === 'new') await onNewPassword?.(password);
      if (mode === 'signup' && !(await onSignUp?.(address, password))) showSent('signup');
      if (mode === 'forgot') {
        await onReset?.(address);
        showSent('reset');
      }
    });
  };

  const sendAgain = () =>
    attempt(
      async () => {
        await (sent === 'signup' ? onResend : onReset)?.(email);
        setAgain(true);
      },
      { stays: true },
    );

  return (
    <div className="ls-login page">
      <div
        className="side"
        style={{
          display: 'flex',
          flexDirection: 'column',
          minHeight: '100vh',
          boxSizing: 'border-box',
          padding: 'min(28px, 3.4vh) clamp(20px, 4vw, 60px) min(12px, 1.4vh)', // the min(…vh) spacings give way on a short window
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
            padding: 'clamp(0px, calc(10vh - 60px), 12px) 0', // centred, so this only matters when the window is short, and there it goes
          }}
        >
          {!sent && (
            <div>
              {social && (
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
              )}
              <h1 className="title" style={{ marginTop: 'min(30px, 3vh)' }}>
                {screen.title}
              </h1>
              {notice ? (
                <p role="alert" className="alert" style={{ marginTop: 'min(12px, 1.5vh)' }}>
                  {notice}
                </p>
              ) : (
                <p className="lead" style={{ marginTop: 'min(12px, 1.5vh)' }}>
                  {screen.lead}
                </p>
              )}
              {social && (
                <>
                  <button
                    type="button"
                    className="main btn full"
                    onClick={() => attempt(async () => onGoogle?.())}
                    disabled={busy}
                    style={{ marginTop: 'min(32px, 3.4vh)' }}
                  >
                    Continue with Google
                  </button>
                  <div className="sub" style={{ margin: 'min(26px, 2.2vh) 0', display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <span className="rule" />
                    or
                    <span className="rule" />
                  </div>
                </>
              )}
              <form onSubmit={submit} noValidate style={social ? undefined : { marginTop: 'min(28px, 3.6vh)' }}>
                {mode !== 'new' && (
                  <Field
                    id="email"
                    label="Email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setError('');
                    }}
                  />
                )}
                {mode !== 'forgot' && (
                  <Field
                    id="password"
                    label={mode === 'new' ? 'New password' : 'Password'}
                    type={reveal ? 'text' : 'password'}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    placeholder={mode === 'signup' ? `At least ${MIN_PASSWORD} characters` : undefined}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError('');
                    }}
                    side={
                      mode === 'login' && (
                        <button type="button" className="plain" onClick={() => go('forgot')}>
                          Forgot password?
                        </button>
                      )
                    }
                  >
                    <button type="button" className="plain reveal" onClick={() => setReveal(!reveal)}>
                      {reveal ? 'Hide' : 'Show'}
                    </button>
                  </Field>
                )}
                <p id="form-note" role="alert" className="alert">
                  {error}
                </p>
                <button
                  type="submit"
                  className={`${social ? 'second' : 'main'} btn full`}
                  disabled={busy}
                  style={{ marginTop: 'min(14px, 1.8vh)' }}
                >
                  {busy ? screen.working : screen.action}
                </button>
              </form>
              {mode === 'forgot' && (
                <button type="button" className="plain" onClick={() => go('login')} style={{ marginTop: '16px', minHeight: '44px' }}>
                  Back to log in
                </button>
              )}
              {social && (
                <p className="sub" style={{ marginTop: 'min(24px, 2.2vh)' }}>
                  By continuing you agree to the <a href={links.terms ?? '/terms'}>Terms</a> and the{' '}
                  <a href={links.privacy ?? '/privacy'}>Privacy Policy</a>.
                </p>
              )}
            </div>
          )}
          {sent && (
            <div role="status">
              <h1 className="title">Check your inbox</h1>
              <p className="lead" style={{ marginTop: '14px', overflowWrap: 'anywhere' }}>
                {sent === 'signup' ? 'We sent a link to ' : 'If there’s an account for '}
                <span style={{ color: '#fff' }}>{email}</span>
                {sent === 'signup'
                  ? '. Open it in this browser to finish signing up. Nothing there? Look in spam, or log in if you already have an account.'
                  : ', we sent it a link. Open it in this browser. Nothing there? Look in spam.'}
              </p>
              {error && (
                <p role="alert" className="alert" style={{ marginTop: '12px' }}>
                  {error}
                </p>
              )}
              <div style={{ marginTop: '32px', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                <button type="button" className="second btn" onClick={sendAgain} disabled={busy} style={{ minHeight: '50px', padding: '0 20px' }}>
                  {busy ? 'Sending' : again ? 'Sent again' : 'Send it again'}
                </button>
                <button
                  type="button"
                  className="plain"
                  onClick={() => {
                    setSent('');
                    setError('');
                    setPassword('');
                    push();
                  }}
                  style={{ minHeight: '50px', padding: '0 14px' }}
                >
                  Use another email
                </button>
              </div>
            </div>
          )}
        </main>
      </div>
      <LoginStrip tint={tint} kick={kick} />
      <HelpButton />
    </div>
  );
}
