"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./HoverVideo.module.css";

/*
  A short that plays, without sound, while the mouse is over its card. Nothing of the video is downloaded until then, so pages
  open as fast as before. Touch screens have no "over", so there the picture just stays and a tap opens the short as usual.

  Use `useHoverPreview()` for the card: spread `handlers` on it, and draw <HoverVideo> over its picture while `playing` is true.
*/
const START_AFTER_MS = 150; // moving the mouse across a row of cards on the way somewhere else starts nothing

export function useHoverPreview() {
  const [playing, setPlaying] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  function start() {
    clearTimeout(timer.current);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return; // the person asked for less movement
    timer.current = setTimeout(() => setPlaying(true), START_AFTER_MS);
  }
  function stop() {
    clearTimeout(timer.current);
    setPlaying(false);
  }

  const handlers = {
    onPointerEnter: (event) => event.pointerType === "mouse" && start(),
    onPointerLeave: stop,
    // for keyboard users: reaching the card with Tab plays it too (a mouse click also focuses it, which must not)
    onFocus: (event) => event.target.matches(":focus-visible") && start(),
    onBlur: (event) => !event.currentTarget.contains(event.relatedTarget) && stop(), // moving on inside the card keeps it playing
  };
  return { playing, stop, handlers };
}

// The video itself. It stays see-through until its first frame plays, so the picture under it never flashes black.
// sound: the short was opened, so it starts from the beginning, heard. paused: it was clicked there. onTime(seconds) is told how
// much is left as it plays, and null when the video goes.
export default function HoverVideo({ src, sound = false, paused = false, onTime }) {
  const player = useRef(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => () => onTime?.(null), [onTime]);

  useEffect(() => {
    const video = player.current;
    video.src = src;
    video.play().catch(() => {}); // a browser may refuse; the still picture stays
    return () => {
      video.removeAttribute("src"); // stops the download at once when the mouse leaves
      video.load();
    };
  }, [src]);

  useEffect(() => {
    if (!sound) return;
    const video = player.current;
    video.muted = false;
    video.currentTime = 0;
    video.play().catch(() => {});
    return () => {
      video.muted = true; // back to the silent preview
    };
  }, [sound, src]);

  useEffect(() => {
    if (!sound) return;
    if (paused) player.current.pause();
    else player.current.play().catch(() => {});
  }, [sound, paused]);

  return (
    <video
      ref={player}
      className={styles.video}
      data-visible={visible || undefined}
      muted
      loop
      playsInline
      tabIndex={-1}
      aria-hidden="true"
      onPlaying={() => setVisible(true)}
      onTimeUpdate={({ currentTarget: { duration, currentTime } }) => Number.isFinite(duration) && onTime?.(Math.round(duration - currentTime))}
    />
  );
}
