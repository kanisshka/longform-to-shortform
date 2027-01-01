'use client';
import { useRef, useState } from 'react';
import { isPlanRefusal } from '@/features/plans/planRules';
import Icon from './Icon';
import UpgradeButton from './UpgradeButton';

// only the best known sites: the full list ran to three lines on a phone
const WORKS = 'Works with YouTube, Google Drive, Twitch, Loom and more.';
const TYPES = ['mp4', 'mov', 'm4v', 'webm', 'mkv'];
const ACCEPT = TYPES.map((t) => '.' + t).join(',');

const UploadIcon = () => (
  <Icon size={18} box={18} stroke={1.6}>
    <path d="M9 12V2.5M5 6l4-3.7L13 6M2.5 15.5h13" />
  </Icon>
);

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
    } catch (e) {
      setError(e?.message || message); // the app's own errors are plain sentences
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
    file = useRef(null),
    note = s.error || props.notice;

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
          className="second up pick"
          disabled={s.starting}
          onClick={() => file.current.click()}
          aria-label="Upload a video"
          style={{ flex: 'none', padding: '0 20px' }}
        >
          <UploadIcon />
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
          style={{ padding: '0 14px', border: '0', background: 'transparent', fontSize: '18px' }}
        />
        <button type="submit" className="main go" disabled={s.starting}>
          {s.starting ? 'Starting' : 'Find clips'}
        </button>
        <input ref={file} type="file" hidden accept={ACCEPT} onChange={s.choose} />
      </form>
      <p id="link-note" role="status" className={note ? 'alert' : 'sub'} style={{ marginTop: '12px' }}>
        {note || WORKS}
      </p>
      {isPlanRefusal(note) && <UpgradeButton reason={note} />}
    </>
  );
}

// The large version for someone with no videos yet
export function FirstStartBox(props) {
  const s = useStart(props),
    file = useRef(null),
    note = s.error || props.notice;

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
      <div className="half" style={{ alignItems: 'flex-start' }}>
        <h2 className="head">
          {s.over ? 'Let go to add it' : 'Drop a long video here'}
        </h2>
        <p className="sub" style={{ margin: '6px 0 24px' }}>MP4, MOV, M4V, WebM or MKV</p>
        <button
          type="button"
          className="second pick"
          disabled={s.starting}
          onClick={() => file.current.click()}
          style={{ marginTop: 'auto', padding: '0 22px' }}
        >
          <UploadIcon />
          Choose a file
        </button>
      </div>
      <div className="half">
        <h2 className="head">
          <label htmlFor="link">Or paste a link</label>
        </h2>
        <p
          id="link-note"
          role="status"
          className={note ? 'alert' : 'sub'}
          style={{ margin: '6px 0 24px' }}
        >
          {note || WORKS}
        </p>
        {isPlanRefusal(note) && <UpgradeButton reason={note} style={{ alignSelf: 'flex-start', marginTop: '-12px', marginBottom: '20px' }} />}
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
              padding: '0 16px',
              border: '1px solid #3a3a41',
              borderRadius: '9px',
              background: '#0e0e10',
              fontSize: '17px',
            }}
          />
          <button type="submit" className="main go" disabled={s.starting}>
            {s.starting ? 'Starting' : 'Find clips'}
          </button>
        </div>
      </div>
      <input ref={file} type="file" hidden accept={ACCEPT} onChange={s.choose} />
    </form>
  );
}
