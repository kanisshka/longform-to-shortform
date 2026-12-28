'use client';
import { useEffect, useState } from 'react';

// Moves captions on one word at a time. Stays still when the visitor asks for less motion, and does nothing while not `active`.
export function useBeat(active = true) {
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    if (!active) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const id = setInterval(() => {
      if (!mq.matches && !document.hidden) setBeat((b) => b + 1);
    }, 380);
    return () => clearInterval(id);
  }, [active]);
  return beat;
}
