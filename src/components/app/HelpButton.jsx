'use client';
import { useEffect, useRef, useState } from 'react';
import { HELP_EMAIL } from './contact';
import './HelpButton.css';

// Hidden on every page for now. Change to true to bring the button back.
const SHOW_HELP_BUTTON = false;

// The round help button floating at the bottom right. Pressing it shows where to write.
export default function HelpButton() {
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return;
    const key = (event) => event.key === 'Escape' && setOpen(false);
    const away = (event) => !box.current?.contains(event.target) && setOpen(false);
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', away);
    return () => {
      document.removeEventListener('keydown', key);
      document.removeEventListener('pointerdown', away);
    };
  }, [open]);

  if (!SHOW_HELP_BUTTON) return null;

  return (
    <div className="help-float" ref={box}>
      {open && (
        <div className="help-card" role="dialog" aria-label="Help">
          <h2>Need help?</h2>
          <p>Email your problem to</p>
          <a href={`mailto:${HELP_EMAIL}`}>{HELP_EMAIL}</a>
        </div>
      )}
      <button type="button" className="help-button" aria-label="Help" aria-expanded={open} onClick={() => setOpen(!open)}>
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {open ? (
            <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
          ) : (
            <path d="M8.4 8.6a3.7 3.7 0 0 1 7.2 1.2c0 2.5-3.6 3-3.6 5.4M12 19.2h.01" />
          )}
        </svg>
      </button>
    </div>
  );
}
