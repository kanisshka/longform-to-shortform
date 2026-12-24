"use client";

import { useEffect } from "react";

// Home always opens at its top, where the box to add a video is, also after "Back" (the browser would scroll it to where it was
// left). While Home is open it scrolls smoothly and without a visible scroll bar; other pages are left as they are.
export default function HomeScroll() {
  useEffect(() => {
    window.history.scrollRestoration = "manual"; // kept with Home's place in the history, so coming back does not move the page
    window.scrollTo({ top: 0, behavior: "instant" });
    document.documentElement.classList.add("home-scroll");
    return () => {
      window.history.scrollRestoration = "auto"; // by now the history is on the next page, which behaves as usual
      document.documentElement.classList.remove("home-scroll");
    };
  }, []);
  return null;
}
