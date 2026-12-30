"use client";

import { useEffect, useRef } from "react";

// A <dialog> that is open, as a modal window, from the moment it is on the page. The page behind it does not scroll.
export function useModal() {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);
  return ref;
}
