'use client';
import { useState } from 'react';

// The "Paste a video link" field. This only checks the shape of the link: the server must validate it again.
export default function LinkBox({ id, style, onLink }) {
  const [error, setError] = useState('');

  const submit = (e) => {
    e.preventDefault();
    const value = new FormData(e.currentTarget).get('link').trim();
    let url;
    try {
      url = new URL(value);
    } catch {
      url = null;
    }
    if (!url || !['http:', 'https:'].includes(url.protocol)) return setError('Paste a full video link that starts with https://');
    setError(onLink?.(url.href) || ''); // the app answers with a message when it can't use the link
  };

  return (
    <>
      <form onSubmit={submit} noValidate style={style}>
        <label htmlFor={id} className="hidden-label">
          Video link
        </label>
        <input
          id={id}
          name="link"
          type="url"
          placeholder="Paste a video link"
          autoComplete="off"
          aria-invalid={!!error}
          aria-describedby={error ? id + '-error' : undefined}
          style={{
            flex: 1,
            minWidth: 0,
            minHeight: 50,
            padding: '0 14px',
            border: 0,
            borderRadius: 9,
            background: 'transparent',
            color: '#fff',
            fontSize: 17,
          }}
        />
        <button type="submit" className="go" style={{ flex: 'none', minHeight: 50, padding: '0 22px', fontSize: 16 }}>
          Find my clips
        </button>
      </form>
      {error && (
        <p id={id + '-error'} role="alert" style={{ marginTop: 10, fontSize: 15, color: '#fff' }}>
          {error}
        </p>
      )}
    </>
  );
}
