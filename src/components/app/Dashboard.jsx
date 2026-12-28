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
  adding = null,
  notice,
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
  // A video on its way to the server, or being worked on. A link the server has not answered yet changes nothing.
  const loading = adding && !adding.waiting ? adding : job;

  return (
    <div className="ls-dash app">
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
          {/* hidden, not removed, while loading: a typed link and an error message are still there if adding fails */}
          {home && none && !job && (
            <div hidden={!!loading}>
              <FirstVisit
                returning={returning}
                freeLeft={freeLeft}
                adding={adding}
                notice={notice}
                onLink={onLink}
                onUpload={onUpload}
                onUndo={onUndo}
              />
            </div>
          )}
          {home && !(none && !job) && (
            <section hidden={!!loading}>
              <h1 className="title">Hey there. What are we cutting today?</h1>
              <StartBox busy={!!(job || adding)} notice={notice} onLink={onLink} onUpload={onUpload} />
            </section>
          )}
          {home && loading && <Progress job={loading} onStop={adding ? undefined : onStop} />}
          {!home && <h1 className="title">My clips</h1>}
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
              <p className="lead" style={{ maxWidth: '32em' }}>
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
