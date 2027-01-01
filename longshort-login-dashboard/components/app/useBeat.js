'use client';
import { useEffect, useState } from 'react';

// Moves captions on one word at a time. Stays still when the visitor asks for less motion.
export function useBeat() {
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const id = setInterval(() => {
      if (!mq.matches && !document.hidden) setBeat((b) => b + 1);
    }, 380);
    return () => clearInterval(id);
  }, []);
  return beat;
}
