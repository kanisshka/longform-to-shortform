"use client";

import { useEffect, useRef, useState } from "react";

/*
  A percentage that glides instead of jumping. `target` (0 to 100) is the real progress, which arrives in jumps every second or two.
  The number returned glides toward it (and a little ahead of it, so it never stands still between updates, but never past 99 until
  the work is really finished), and it never goes backwards. When `target` reaches 100 it glides on to 100 and then calls `onFinished`.
  Used by the loading screens (MakingProgress, the edit window).
*/
const LEAD = 4; // how far ahead of the real progress the shown number may creep
const GLIDE_MS = 1800; // the larger, the slower and smoother it moves
const FINISH_GLIDE_MS = 260; // the last stretch to 100 is quicker

export function useGlidingPercent(target, onFinished) {
  const targetRef = useRef(target);
  const shownRef = useRef(0);
  const doneRef = useRef(false);
  const finishedRef = useRef(onFinished);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    targetRef.current = target;
    finishedRef.current = onFinished;
  });

  useEffect(() => {
    let frame;
    let last = performance.now();
    function tick(now) {
      const elapsed = Math.min(now - last, 100);
      last = now;
      const real = targetRef.current;
      const goal = real >= 100 ? 100 : Math.min(real + LEAD, 99);
      const gap = goal - shownRef.current;
      if (gap > 0.001) {
        const glide = real >= 100 ? FINISH_GLIDE_MS : GLIDE_MS;
        shownRef.current = Math.min(shownRef.current + gap * (1 - Math.exp(-elapsed / glide)), goal);
        setShown(shownRef.current);
      }
      if (real >= 100 && shownRef.current >= 99.6 && !doneRef.current) {
        doneRef.current = true;
        shownRef.current = 100;
        setShown(100);
        setTimeout(() => finishedRef.current?.(), 350); // a moment on 100% before the result appears
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return shown;
}
