'use client';
import { useState } from 'react';
import Logo from './Logo';

const NAV = [
  { id: 'home', label: 'Home', icon: 'M3 9l7-6 7 6v8h-5v-5H8v5H3z' },
  {
    id: 'clips',
    label: 'My clips',
    icon: 'M4.5 3h11A1.5 1.5 0 0 1 17 4.5v11a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 15.5v-11A1.5 1.5 0 0 1 4.5 3zM8.5 7.2v5.6L13 10z',
  },
];

export default function Sidebar({ view, go, links, onLogout }) {
  const [open, setOpen] = useState(true);

  return (
    <aside
      className="rail"
      style={{
        flex: 'none',
        width: open ? 232 : 73,
        boxSizing: 'border-box',
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        padding: '20px 14px',
        borderRight: '1px solid #222226',
        overflow: 'hidden',
      }}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', justifyContent: 'space-between' }}>
        <a
          href={links.landing ?? '/'}
          aria-label="longshort home"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '11px',
            minHeight: '44px',
            padding: '0 0 0 7px',
            color: '#f4f3ef',
            fontFamily: 'Archivo, sans-serif',
            fontSize: '20px',
            fontWeight: '700',
            whiteSpace: 'nowrap',
          }}
        >
          <Logo width={29} word={open} />
        </a>
        <button
          type="button"
          className="fold nav"
          onClick={() => setOpen(!open)}
          aria-label={open ? 'Close sidebar' : 'Open sidebar'}
          aria-expanded={open}
          style={{
            display: 'grid',
            placeItems: 'center',
            width: '44px',
            height: '44px',
            padding: '0',
            borderRadius: '9px',
            color: '#c6c6cb',
          }}
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <rect x="2" y="3" width="16" height="14" rx="3" />
            <path d="M7.5 3v14" />
          </svg>
        </button>
      </div>
      <nav aria-label="Main" style={{ marginTop: '26px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
        {NAV.map((n) => (
          <button
            key={n.id}
            type="button"
            className="nav"
            onClick={() => go(n.id)}
            aria-current={view === n.id ? 'page' : undefined}
            aria-label={n.label}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '13px',
              minHeight: '46px',
              padding: '0 12px',
              borderRadius: '9px',
              fontWeight: '500',
              textAlign: 'left',
              whiteSpace: 'nowrap',
            }}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
              strokeLinecap="round"
              aria-hidden="true"
              style={{ flex: 'none' }}
            >
              <path d={n.icon} />
            </svg>
            {open && <span>{n.label}</span>}
          </button>
        ))}
      </nav>
      <div className="low" style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <a
          href={links.settings ?? '/settings'}
          className="nav"
          aria-label="Settings"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '13px',
            minHeight: '46px',
            padding: '0 12px',
            borderRadius: '9px',
            fontWeight: '500',
            whiteSpace: 'nowrap',
          }}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            aria-hidden="true"
            style={{ flex: 'none' }}
          >
            <path d="M3 6h8M15 6h2M3 14h2M9 14h8" />
            <circle cx="13" cy="6" r="2" />
            <circle cx="7" cy="14" r="2" />
          </svg>
          {open && <span>Settings</span>}
        </a>
        <button
          type="button"
          onClick={onLogout}
          className="nav"
          aria-label="Log out"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '13px',
            minHeight: '46px',
            padding: '0 12px',
            borderRadius: '9px',
            fontWeight: '500',
            whiteSpace: 'nowrap',
            textAlign: 'left',
            color: '#c6c6cb',
          }}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            style={{ flex: 'none' }}
          >
            <path d="M8 3H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3M12.5 6.5L16 10l-3.5 3.5M16 10H8" />
          </svg>
          {open && <span>Log out</span>}
        </button>
      </div>
    </aside>
  );
}
