'use client';
import { useRef, useState } from 'react';

const WORKS =
  'Works with YouTube, Google Drive, Twitch, Dropbox, Loom, Kick, Rumble, Dailymotion, Wistia, Vidyard and Streamable.';
const TYPES = ['mp4', 'mov', 'm4v', 'webm', 'mkv'];
const ACCEPT = TYPES.map((t) => '.' + t).join(',');

// These checks only help the person. The server must check the link and the file again.
function useStart({ busy, onLink, onUpload }) {
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const [over, setOver] = useState(false);
  const [starting, setStarting] = useState(false);

  const run = async (work, message) => {
    if (starting) return;
    if (busy) return setError('One video is already being cut. Add the next one when it’s done.');
    setError('');
    setStarting(true);
    try {
      await work();
      setLink('');
    } catch {
      setError(message);
    }
    setStarting(false);
  };
  const add = (file) => {
    if (!file) return;
    if (!TYPES.includes(file.name.split('.').pop().toLowerCase()))
      return setError('That file type won’t work. Use MP4, MOV, M4V, WebM or MKV.');
    run(() => onUpload?.(file), 'The upload didn’t go through. Check your connection and try again.');
  };

  return {
    link,
    error,
    over,
    starting,
    type: (e) => {
      setLink(e.target.value);
      setError('');
    },
    submit: (e) => {
      e.preventDefault();
      let url;
      try {
        url = new URL(link.trim());
      } catch {
        url = null;
      }
      if (!url || !['http:', 'https:'].includes(url.protocol))
        return setError('Paste a full video link that starts with https://');
      run(() => onLink?.(url.href), 'We couldn’t open that link. Check that the video is public and try again.');
    },
    choose: (e) => {
      add(e.target.files[0]);
      e.target.value = '';
    },
    dragOver: (e) => {
      e.preventDefault();
      setOver(true);
    },
    dragLeave: (e) => {
      if (!e.currentTarget.contains(e.relatedTarget)) setOver(false);
    },
    drop: (e) => {
      e.preventDefault();
      setOver(false);
      add(e.dataTransfer.files[0]);
    },
  };
}

// The one-line box on the normal dashboard
export function StartBox(props) {
  const s = useStart(props),
    file = useRef(null);

  return (
    <>
      <form
        className="box"
        onSubmit={s.submit}
        onDragOver={s.dragOver}
        onDragLeave={s.dragLeave}
        onDrop={s.drop}
        noValidate
        style={{
          marginTop: '28px',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          padding: '7px',
          borderRadius: '14px',
          background: s.over ? '#2a2a2f' : '#1d1d21',
          border: `1px solid ${s.over ? '#f4f3ef' : '#3a3a41'}`,
        }}
      >
        <button
          type="button"
          className="second up"
          disabled={s.starting}
          onClick={() => file.current.click()}
          aria-label="Upload a video"
          style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: '10px', minHeight: '56px', padding: '0 20px' }}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 18 18"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M9 12V2.5M5 6l4-3.7L13 6M2.5 15.5h13" />
          </svg>
          <span>Upload</span>
        </button>
        <label
          htmlFor="link"
          style={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)' }}
        >
          Video link
        </label>
        <input
          id="link"
          className="lk"
          type="url"
          autoComplete="off"
          placeholder={s.over ? 'Drop your video here' : 'Paste a video link'}
          value={s.link}
          onChange={s.type}
          aria-describedby="link-note"
          style={{
            flex: '1',
            minWidth: '0',
            minHeight: '56px',
            boxSizing: 'border-box',
            padding: '0 14px',
            border: '0',
            background: 'transparent',
            color: '#fff',
            fontSize: '18px',
          }}
        />
        <button
          type="submit"
          className="main"
          disabled={s.starting}
          style={{ flex: 'none', minHeight: '56px', padding: '0 clamp(16px, 2vw, 28px)' }}
        >
          {s.starting ? 'Starting' : 'Find clips'}
        </button>
        <input ref={file} type="file" hidden accept={ACCEPT} onChange={s.choose} />
      </form>
      <p id="link-note" role="status" style={{ marginTop: '12px', fontSize: '15px', color: s.error ? '#ffb4a0' : '#a3a3aa' }}>
        {s.error || WORKS}
      </p>
    </>
  );
}

// The large version for someone with no videos yet
export function FirstStartBox(props) {
  const s = useStart(props),
    file = useRef(null);

  return (
    <form
      className="box start"
      onSubmit={s.submit}
      onDragOver={s.dragOver}
      onDragLeave={s.dragLeave}
      onDrop={s.drop}
      noValidate
      style={{
        marginTop: '28px',
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.35fr)',
        borderRadius: '14px',
        background: s.over ? '#2a2a2f' : '#17171a',
        border: `1px solid ${s.over ? '#f4f3ef' : '#3a3a41'}`,
      }}
    >
      <div
        className="half"
        style={{ padding: 'clamp(22px, 2.6vw, 38px)', display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}
      >
        <h2 style={{ fontSize: '24px', lineHeight: '1.25', fontWeight: '500', letterSpacing: '-.018em' }}>
          {s.over ? 'Let go to add it' : 'Drop a long video here'}
        </h2>
        <p style={{ margin: '6px 0 24px', fontSize: '15px', color: '#a3a3aa' }}>MP4, MOV, M4V, WebM or MKV</p>
        <button
          type="button"
          className="second"
          disabled={s.starting}
          onClick={() => file.current.click()}
          style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: '10px', minHeight: '56px', padding: '0 22px' }}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 18 18"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M9 12V2.5M5 6l4-3.7L13 6M2.5 15.5h13" />
          </svg>
          Choose a file
        </button>
      </div>
      <div
        className="half"
        style={{ padding: 'clamp(22px, 2.6vw, 38px)', borderLeft: '1px solid #2f2f35', display: 'flex', flexDirection: 'column' }}
      >
        <h2 style={{ fontSize: '24px', lineHeight: '1.25', fontWeight: '500', letterSpacing: '-.018em' }}>
          <label htmlFor="link">Or paste a link</label>
        </h2>
        <p
          id="link-note"
          role="status"
          style={{ margin: '6px 0 24px', fontSize: '15px', color: s.error ? '#ffb4a0' : '#a3a3aa' }}
        >
          {s.error || WORKS}
        </p>
        <div style={{ marginTop: 'auto', display: 'flex', gap: '8px' }}>
          <input
            id="link"
            className="lk field"
            type="url"
            autoComplete="off"
            placeholder="https://"
            value={s.link}
            onChange={s.type}
            aria-describedby="link-note"
            style={{
              flex: '1',
              minWidth: '0',
              minHeight: '56px',
              boxSizing: 'border-box',
              padding: '0 16px',
              border: '1px solid #3a3a41',
              borderRadius: '9px',
              background: '#0e0e10',
              color: '#fff',
              fontSize: '17px',
            }}
          />
          <button
            type="submit"
            className="main"
            disabled={s.starting}
            style={{ flex: 'none', minHeight: '56px', padding: '0 clamp(16px, 2vw, 28px)' }}
          >
            {s.starting ? 'Starting' : 'Find clips'}
          </button>
        </div>
      </div>
      <input ref={file} type="file" hidden accept={ACCEPT} onChange={s.choose} />
    </form>
  );
}
