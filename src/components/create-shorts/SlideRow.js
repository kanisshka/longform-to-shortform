"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import styles from "./SlideRow.module.css";

/*
  A single row that slides sideways (swipe, scroll, or the two arrow buttons), so a long list of choices takes the space of one row.
  The arrows are disabled at each end. The children are the cards.
*/
// A few pixels of slack: snapping can leave the row a pixel or two from its very start or end, and the arrow must then still count it as the end.
const EDGE_SLACK = 8;

export default function SlideRow({ label, children }) {
  const trackRef = useRef(null);
  const [edges, setEdges] = useState({ atStart: true, atEnd: false });

  function updateEdges() {
    const track = trackRef.current;
    setEdges({ atStart: track.scrollLeft <= EDGE_SLACK, atEnd: track.scrollLeft + track.clientWidth >= track.scrollWidth - EDGE_SLACK });
  }

  useEffect(() => {
    updateEdges();
    window.addEventListener("resize", updateEdges);
    return () => window.removeEventListener("resize", updateEdges);
  }, []);

  const slide = (direction) => trackRef.current.scrollBy({ left: direction * trackRef.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    <div className={styles.slider}>
      <button type="button" className={styles.arrow} data-side="left" onClick={() => slide(-1)} disabled={edges.atStart} aria-label={`Show earlier ${label}`}>
        <ChevronLeftIcon size={18} />
      </button>
      <div ref={trackRef} className={styles.track} onScroll={updateEdges}>
        {children}
      </div>
      <button type="button" className={styles.arrow} data-side="right" onClick={() => slide(1)} disabled={edges.atEnd} aria-label={`Show more ${label}`}>
        <ChevronRightIcon size={18} />
      </button>
    </div>
  );
}
