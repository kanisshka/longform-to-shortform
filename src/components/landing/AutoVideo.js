"use client";

import { useEffect, useRef } from "react";

/*
  A muted, looping video that plays only while it is on screen, and not at all for visitors who asked their system for less motion
  (they see the still `poster` picture). Used for the real sample shorts on the landing page.
*/
export default function AutoVideo({ src, poster, label, className }) {
  const ref = useRef(null);

  useEffect(() => {
    const video = ref.current;
    if (!video || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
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

  return <video ref={ref} className={className} src={src} poster={poster} muted loop playsInline preload="metadata" aria-label={label} />;
}
