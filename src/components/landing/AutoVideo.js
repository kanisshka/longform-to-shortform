"use client";

import { useEffect, useRef } from "react";

/*
  A muted, looping video that plays only while it is on screen, and not at all for visitors who asked their system for less motion
  (they see the still `poster` picture), and on a slow connection or with data saver on (nothing is downloaded until it plays). Used for the real sample shorts on the landing page.
*/
// Data saver on, or a 2G / 3G connection: the pictures stay still and no video is downloaded.
function isSlowConnection() {
  const connection = navigator.connection;
  return Boolean(connection && (connection.saveData || /^(slow-2g|2g|3g)$/.test(connection.effectiveType)));
}

export default function AutoVideo({ src, poster, label, className }) {
  const ref = useRef(null);

  useEffect(() => {
    const video = ref.current;
    if (!video || window.matchMedia("(prefers-reduced-motion: reduce)").matches || isSlowConnection()) return; // the poster stays: nothing big is downloaded
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) video.play().catch(() => {}); // a browser may refuse to autoplay; the poster stays then
        else video.pause();
      },
      { threshold: 0.3 },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  return <video ref={ref} className={className} src={src} poster={poster} muted loop playsInline preload="none" aria-label={label} />;
}
