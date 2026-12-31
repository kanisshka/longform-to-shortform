'use client';
import { createContext, useContext, useEffect, useState } from 'react';

// One clock for the whole page: captions step a word on every beat, and Pause stops everything.
const Motion = createContext({ beat: 0, paused: false, setPaused: () => {} });
export const useMotion = () => useContext(Motion);

export function MotionProvider({ children }) {
  const [beat, setBeat] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setPaused(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      if (!document.hidden) setBeat((b) => b + 1);
    }, 380);
    return () => clearInterval(id);
  }, [paused]);

  return <Motion.Provider value={{ beat, paused, setPaused }}>{children}</Motion.Provider>;
}

// Splits a caption into words and says how each one looks on this beat.
export function spoken(text, style, beat) {
  const words = text.split(' ');
  const now = beat % (words.length + 2);
  return words.map((t, j) => {
    const on = j === now;
    return {
      t,
      c: on || (style.fill && j < now) ? style.hot : style.dim || '#fff',
      b: on && style.box ? style.box : 'transparent',
      p: style.box ? '.16em' : '0',
      m: style.box ? '-.02em' : '.1em',
      s: on && style.s ? style.s : 'none',
    };
  });
}
