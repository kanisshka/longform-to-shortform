"use client";

import { useEffect } from "react";

// Home scrolls smoothly and without a visible scroll bar; other pages are left as they are.
export default function HomeScroll() {
  useEffect(() => {
    document.documentElement.classList.add("home-scroll");
    return () => document.documentElement.classList.remove("home-scroll");
  }, []);
  return null;
}
