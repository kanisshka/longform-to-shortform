'use client';
import { useState } from 'react';
import dynamic from 'next/dynamic';
import './app.css';
import FirstVisit from './FirstVisit';
import HelpButton from './HelpButton';
import Progress from './Progress';
import Sidebar from './Sidebar';
import { StartBox } from './StartBox';
import VideoCard from './VideoCard';

const ON_HOME = 3; // one row of cards; the rest are on My clips
// the players and the edit window come with it, so they are only fetched by someone who opens Favorites
const Favorites = dynamic(() => import('./Favorites'));

// Everything shown here comes in as props. See HANDOFF-APP.md for each one.
export default function Dashboard({
  projects,
  favorites = [],
  job = null,
  adding = null,
  notice,
  returning = false,
  view: outside,
  onView,
  onLink,
  onUpload,
  onStop,
  onDelete,
  onUndo,
  onLogout,
  settings,
  links = {},
}) {
  const [inside, setInside] = useState('home');
  const view = outside ?? inside;
  const go = onView ?? setInside;
  const home = view === 'home',
    clips = view === 'clips',
    none = !projects.length;
  // A video on its way to the server, or being worked on. A link the server has not answered yet changes nothing.
  const loading = adding && !adding.waiting ? adding : job;

  return (
    <div className="ls-dash app">
      <Sidebar view={view} go={go} links={links} />
      <main
        style={{
          flex: '1',
          minWidth: '0',
          boxSizing: 'border-box',
          padding: 'clamp(28px, 4vw, 56px) clamp(16px, 3.4vw, 56px) 104px', // the help button never covers the last row
        }}
      >
        <div style={{ maxWidth: '1240px', margin: '0 auto' }}>
          {/* hidden, not removed, while loading: a typed link and an error message are still there if adding fails */}
          {home && none && !job && (
            <div hidden={!!loading}>
              <FirstVisit
                returning={returning}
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
          {clips && <h1 className="title">My clips</h1>}
          {view === 'favorites' && <Favorites items={favorites} />}
          {view === 'settings' && (
            <>
              <h1 className="title">Settings</h1>
              {settings}
              <button type="button" className="second block" onClick={onLogout} style={{ minHeight: '46px', padding: '0 22px' }}>
                Log out
              </button>
            </>
          )}
          {home && !none && (
            <div
              className="block"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px 24px' }}
            >
              <h2 className="head">Recent videos</h2>
              <button type="button" className="second" onClick={() => go('clips')} style={{ minHeight: '40px', padding: '0 16px' }}>
                View all
              </button>
            </div>
          )}
          {(home || clips) && !none && (
            <ul className="cards">
              {(home ? projects.slice(0, ON_HOME) : projects).map((p) => (
                <VideoCard key={p.id} project={p} onDelete={onDelete} />
              ))}
            </ul>
          )}
          {clips && none && (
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
      <HelpButton />
    </div>
  );
}
