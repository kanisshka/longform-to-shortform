"use client";

import { useEffect, useRef, useState } from "react";

/*
  The clock behind the animated demos of the landing page.
  `useDemoClock(totalMs, restMs)` gives `{ ref, t }`: put `ref` on the demo's outer element, and `t` is the time (in ms) inside a loop that
  lasts `totalMs`. Everything a demo shows is worked out from `t`, so the demo is always in a state that makes sense.
  - It only runs while the demo is on screen and the tab is open (nothing runs in the background).
  - For people who asked their system for less motion (prefers-reduced-motion) it does not move: `t` stays at `restMs`, a finished-looking moment.
*/
const TICK_MS = 80;

export function useDemoClock(totalMs, restMs) {
  const ref = useRef(null);
  const [t, setT] = useState(restMs);
  const [reduced, setReduced] = useState(true); // assume "no motion" until we know, so there is no flash of movement
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.25 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (reduced || !visible) return;
    let elapsed = 0;
    const timer = setInterval(() => {
      if (document.hidden) return;
      elapsed = (elapsed + TICK_MS) % totalMs;
      setT(elapsed);
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [reduced, visible, totalMs]);

  return { ref, t: reduced ? restMs : t };
}

// 0 to 1: how far `t` is between `from` and `to`.
export const progressBetween = (t, from, to) => Math.min(Math.max((t - from) / (to - from), 0), 1);
