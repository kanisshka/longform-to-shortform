'use client';
import { useState } from 'react';
import './app.css';
import FirstVisit from './FirstVisit';
import Progress from './Progress';
import Project from './Project';
import Sidebar from './Sidebar';
import { StartBox } from './StartBox';

// Everything shown here comes in as props. See HANDOFF-APP.md for each one.
export default function Dashboard({
  projects,
  job = null,
  returning = false,
  freeLeft,
  view: outside,
  onView,
  onLink,
  onUpload,
  onStop,
  onDelete,
  onUndo,
  onDownload,
  onLogout,
  links = {},
}) {
  const [inside, setInside] = useState('home');
  const view = outside ?? inside;
  const go = onView ?? setInside;
  const home = view === 'home',
    none = !projects.length;

  return (
    <div
      className="ls-dash app"
      style={{
        minHeight: '100vh',
        background: '#0e0e10',
        color: '#f4f3ef',
        fontFamily: "'Mona Sans', 'Helvetica Neue', Arial, sans-serif",
        fontSize: '16px',
        lineHeight: '1.5',
        overflowX: 'clip',
      }}
    >
      <Sidebar view={view} go={go} links={links} onLogout={onLogout} />
      <main
        style={{
          flex: '1',
          minWidth: '0',
          boxSizing: 'border-box',
          padding: 'clamp(28px, 4vw, 56px) clamp(16px, 3.4vw, 56px) 64px',
        }}
      >
        <div style={{ maxWidth: '1240px', margin: '0 auto' }}>
          {home && none && !job && (
            <FirstVisit returning={returning} freeLeft={freeLeft} onLink={onLink} onUpload={onUpload} onUndo={onUndo} />
          )}
          {home && !(none && !job) && (
            <section>
              <h1
                style={{
                  fontSize: 'clamp(30px, 3.1vw, 44px)',
                  lineHeight: '1.06',
                  fontWeight: '500',
                  fontStretch: '108%',
                  letterSpacing: '-.035em',
                  textWrap: 'balance',
                }}
              >
                Hey there. What are we cutting today?
              </h1>
              <StartBox busy={!!job} onLink={onLink} onUpload={onUpload} />
            </section>
          )}
          {!home && (
            <h1
              style={{
                fontSize: 'clamp(30px, 3.1vw, 44px)',
                lineHeight: '1.06',
                fontWeight: '500',
                fontStretch: '108%',
                letterSpacing: '-.035em',
              }}
            >
              My clips
            </h1>
          )}
          {home && job && <Progress job={job} onStop={onStop} />}
          {(home ? projects.slice(0, 1) : projects).map((p) => (
            <Project
              key={p.id}
              project={p}
              onDelete={onDelete}
              onDownload={onDownload}
              onViewAll={home ? () => go('clips') : undefined}
            />
          ))}
          {!home && none && (
            <section style={{ marginTop: '20px' }}>
              <p style={{ maxWidth: '32em', fontSize: '17px', color: '#b9b9bf' }}>
                Nothing here yet. Add a long video and its shorts will show up on this page.
              </p>
              <button
                type="button"
                className="main"
                onClick={() => go('home')}
                style={{ marginTop: '24px', minHeight: '50px', padding: '0 22px' }}
              >
                Add a video
              </button>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
