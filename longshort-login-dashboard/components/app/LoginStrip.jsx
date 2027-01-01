'use client';
import { useEffect, useRef, useState } from 'react';
import { Strip } from './strip';

// tint: colour of the inside of the loop, as [r, g, b] from 0 to 1. kick: change it to give the strip a push.
export default function LoginStrip({ tint, kick }) {
  const canvas = useRef(null),
    strip = useRef(null),
    lastX = useRef(null),
    first = useRef(tint);
  const [live, setLive] = useState(false); // false shows the still picture, also when WebGL2 is missing

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let r;
    try {
      r = new Strip(canvas.current, { atlas: '/longshort/reel-frames.webp', tint: first.current, still: mq.matches });
    } catch {
      return;
    }
    strip.current = r;
    r.load()
      .then(() => {
        if (r.dead) return;
        r.draw();
        r.go();
        setLive(true);
      })
      .catch(() => {});
    const motion = () => {
      r.playing = !mq.matches;
      if (r.playing && r.ready) r.go();
    };
    mq.addEventListener('change', motion);
    const resize = new ResizeObserver(() => r.draw());
    resize.observe(canvas.current);
    const visible = new IntersectionObserver(([e]) => {
      r.on = e.isIntersecting;
      if (r.on && r.ready) r.go();
    });
    visible.observe(canvas.current);
    return () => {
      mq.removeEventListener('change', motion);
      resize.disconnect();
      visible.disconnect();
      r.stop();
      strip.current = null;
    };
  }, []);

  useEffect(() => {
    const r = strip.current;
    if (!r || !kick) return;
    r.tint = tint;
    if (r.playing) r.vel = 1.6;
    else {
      r.col = tint.slice();
      r.draw();
    }
  }, [tint, kick]);

  const grab = (e) => {
    lastX.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const drop = () => {
    lastX.current = null;
  };
  const look = (e) => {
    const r = strip.current;
    if (!r) return;
    const b = e.currentTarget.getBoundingClientRect();
    if (r.playing) r.want = [((e.clientX - b.left) / b.width) * 2 - 1, ((e.clientY - b.top) / b.height) * 2 - 1];
    if (lastX.current === null) return;
    const d = e.clientX - lastX.current;
    lastX.current = e.clientX;
    r.flow -= d * 0.0034;
    r.vel = Math.max(-3, Math.min(3, -d * 0.09));
    if (!r.playing) r.draw();
  };

  return (
    <div
      className="strip"
      onPointerMove={look}
      onPointerDown={grab}
      onPointerUp={drop}
      onPointerCancel={drop}
      style={{ position: 'relative' }}
    >
      <img
        src="/longshort/login-still.webp"
        alt="A strip of video frames looping down the page"
        draggable={false}
        style={{ position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'cover', opacity: live ? 0 : 1 }}
      />
      <canvas
        ref={canvas}
        aria-hidden="true"
        style={{ position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', opacity: live ? 1 : 0 }}
      />
    </div>
  );
}
