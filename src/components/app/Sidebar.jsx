'use client';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { openUpgrade } from '@/features/plans/myPlan';
import Icon from './Icon';
import Logo from './Logo';
import PlanLine from './PlanLine';
import { usePlan } from './usePlan';

// only fetched when the pop-up opens, so no page gets heavier for it
const UpgradeDialog = dynamic(() => import('./UpgradeDialog'));

// where each place in the sidebar lives
export const ADDRESS = { home: '/dashboard', clips: '/videos', favorites: '/favorites', settings: '/settings' };

const NAV = [
  { id: 'home', label: 'Home', icon: 'M3 9l7-6 7 6v8h-5v-5H8v5H3z' },
  {
    id: 'clips',
    label: 'My clips',
    icon: 'M4.5 3h11A1.5 1.5 0 0 1 17 4.5v11a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 15.5v-11A1.5 1.5 0 0 1 4.5 3zM8.5 7.2v5.6L13 10z',
  },
  { id: 'favorites', label: 'Favorites', icon: 'M10 16.5C6 13.9 3 11.2 3 7.8A3.6 3.6 0 0 1 10 6a3.6 3.6 0 0 1 7 1.8c0 3.4-3 6.1-7 8.7z' },
];

export default function Sidebar({ view, go, links = {} }) {
  const [open, setOpen] = useState(true);
  const { account, line, offers, testing, popup, take, close } = usePlan();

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
          aria-label="Clipscaler home"
          className="brand"
          style={{ gap: '11px', padding: '0 0 0 7px', fontSize: '20px', fontWeight: '700' }}
        >
          <Logo word={open} />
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
          <Icon>
            <rect x="2" y="3" width="16" height="14" rx="3" />
            <path d="M7.5 3v14" />
          </Icon>
        </button>
      </div>
      <nav aria-label="Main" style={{ marginTop: '26px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
        {NAV.map((n) => (
          <button
            key={n.id}
            type="button"
            className="nav item"
            onClick={() => go(n.id)}
            aria-current={view === n.id ? 'page' : undefined}
            aria-label={n.label}
          >
            <Icon>
              <path d={n.icon} />
            </Icon>
            {open && <span>{n.label}</span>}
          </button>
        ))}
        <button type="button" className="nav item narrow" onClick={() => go('settings')} aria-current={view === 'settings' ? 'page' : undefined}>
          Settings
        </button>
      </nav>
      <div className="low" style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '4px' }}>
        {open && <PlanLine line={line} onUpgrade={offers?.length ? () => openUpgrade() : null} />}
        <button
          type="button"
          onClick={() => go('settings')}
          className="nav item"
          aria-current={view === 'settings' ? 'page' : undefined}
          aria-label="Settings"
          style={view === 'settings' ? undefined : { color: '#c6c6cb' }}
        >
          <Icon>
            <path d="M3 6h8M15 6h2M3 14h2M9 14h8" />
            <circle cx="13" cy="6" r="2" />
            <circle cx="7" cy="14" r="2" />
          </Icon>
          {open && <span>Settings</span>}
        </button>
      </div>
      {popup && account && offers?.length > 0 && <UpgradeDialog account={account} offers={offers} testing={testing} popup={popup} onChoose={take} onClose={close} />}
    </aside>
  );
}
