'use client';
import { useEffect, useRef, useState } from 'react';
import LinkBox from './LinkBox';
import { Reel } from './reel';
import { canvasLook, captionStyle } from './captionLook';
import { REEL, REEL_FRAMES } from './content';
import { useMotion } from './useMotion';

const limit = (v, max) => Math.max(-max, Math.min(max, v));

export default function Hero({ actions }) {
  const { paused, setPaused } = useMotion();
  const [live, setLive] = useState(false); // false shows the still picture, also when WebGL2 is missing
  const canvas = useRef(null),
    file = useRef(null),
    reel = useRef(null),
    lastX = useRef(null);

  useEffect(() => {
    let r;
    try {
      r = new Reel(canvas.current, {
        atlas: REEL_FRAMES,
        clips: REEL.map((clip) => ({ ...clip, style: canvasLook(captionStyle(clip.caption)) })),
        still: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      });
    } catch {
      return;
    }
    reel.current = r;
    r.load()
      .then(() => {
        if (r.dead) return;
        r.draw();
        r.go();
        setLive(true);
      })
      .catch(() => {});

    const resize = new ResizeObserver(() => r.draw());
    resize.observe(canvas.current);
    const visible = new IntersectionObserver(([e]) => {
      r.on = e.isIntersecting;
      if (r.on && r.ready) r.go();
    });
    visible.observe(canvas.current);
    let y = window.scrollY;
    const scroll = () => {
      r.vel = limit(r.vel + (window.scrollY - y) * 0.004, 2.5);
      y = window.scrollY;
    };
    window.addEventListener('scroll', scroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', scroll);
      resize.disconnect();
      visible.disconnect();
      r.stop();
      reel.current = null;
    };
  }, []);

  useEffect(() => {
    const r = reel.current;
    if (!r) return;
    r.playing = !paused;
    if (!paused && r.ready) r.go();
  }, [paused, live]);

  const look = (e) => {
    if (!reel.current || paused) return;
    const b = e.currentTarget.getBoundingClientRect();
    reel.current.want = [((e.clientX - b.left) / b.width) * 2 - 1, ((e.clientY - b.top) / b.height) * 2 - 1];
  };
  const grab = (e) => {
    lastX.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const drag = (e) => {
    const r = reel.current;
    if (lastX.current === null || !r) return;
    const d = e.clientX - lastX.current;
    lastX.current = e.clientX;
    r.flow -= d * 0.0034;
    r.vel = limit(-d * 0.09, 3);
    if (!r.playing) r.draw();
  };
  const drop = () => {
    lastX.current = null;
  };
  const next = () => {
    if (reel.current?.ready) reel.current.next();
  };

  return (
    <section className="hero" onPointerMove={look}>
      <div className="wrap copy">
        <h1 style={{ fontSize: 'clamp(42px, 5.1vw, 74px)', lineHeight: '.99' }}>
          Turn any long video into <span className="nb">ready-to-post</span> shorts
        </h1>
        <LinkBox
          id="link"
          onLink={actions.onLink}
          style={{
            marginTop: '34px',
            display: 'flex',
            gap: '6px',
            padding: '6px',
            boxSizing: 'border-box',
            borderRadius: '14px',
            background: '#1d1d21',
            border: '1px solid #3a3a41',
          }}
        />
        <p style={{ marginTop: '8px', fontSize: '15px', color: '#b9b9bf' }}>
          <button type="button" className="link" onClick={() => file.current.click()}>
            Upload a file
          </button>
          <input
            ref={file}
            type="file"
            hidden
            accept=".mp4,.mov,.m4v,.webm,.mkv"
            onChange={(e) => {
              if (e.target.files[0]) actions.onUpload?.(e.target.files[0]);
              e.target.value = '';
            }}
          />{' '}
          instead, up to 4 GB
        </p>
      </div>
      <div
        className="reel"
        style={{ zIndex: '0' }}
        onPointerDown={grab}
        onPointerMove={drag}
        onPointerUp={drop}
        onPointerCancel={drop}
      >
        <img
          src="/clipscaler/reel-still.webp"
          alt="A long strip of video frames curls around a finished vertical short with captions"
          style={{ objectFit: 'cover', opacity: live ? 0 : 1 }}
        />
        <canvas ref={canvas} aria-hidden="true" style={{ opacity: live ? 1 : 0 }} />
      </div>
      <div
        style={{
          position: 'absolute',
          right: 'clamp(18px, 3.4vw, 60px)',
          bottom: '20px',
          display: 'flex',
          gap: '8px',
          zIndex: '2',
        }}
      >
        <button
          type="button"
          onClick={() => setPaused(!paused)}
          style={{
            minHeight: '44px',
            padding: '0 16px',
            border: '0',
            borderRadius: '9px',
            background: 'rgba(14,14,16,.86)',
            color: '#fff',
            fontSize: '14px',
          }}
        >
          {paused ? 'Play' : 'Pause'}
        </button>
        <button
          type="button"
          onClick={next}
          style={{
            minHeight: '44px',
            padding: '0 16px',
            border: '0',
            borderRadius: '9px',
            background: 'rgba(14,14,16,.86)',
            color: '#fff',
            fontSize: '14px',
          }}
        >
          Next short
        </button>
      </div>
    </section>
  );
}
