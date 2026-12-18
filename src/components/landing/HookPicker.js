"use client";

import { useEffect, useState } from "react";
import PhonePreview from "@/components/create-shorts/PhonePreview";
import { useBundledFonts } from "@/components/create-shorts/useBundledFonts";
import { useDemoClock } from "./useDemoClock";
import styles from "./Landing.module.css";

const HOOKS = ["Nobody tells you this about pricing", "Why your first price is too low", "Raise prices before you feel ready"];
const EACH_MS = 2600;
const PAUSE_AFTER_CLICK_MS = 7000;

/*
  The third "how it works" card: a small phone with the hook on top, and three hooks to choose from. It moves on its own, choosing each
  hook in turn so the phone's hook changes (that is what "pick a hook" does in the product). A visitor can also tap one: the demo then
  waits a few seconds on that choice before it carries on.
*/
export default function HookPicker() {
  const { ref, t } = useDemoClock(EACH_MS * HOOKS.length, 0);
  const fontsReady = useBundledFonts();
  const [chosen, setChosen] = useState(null); // a hook the visitor tapped, shown instead of the automatic one for a while

  useEffect(() => {
    if (chosen === null) return;
    const timer = setTimeout(() => setChosen(null), PAUSE_AFTER_CLICK_MS);
    return () => clearTimeout(timer);
  }, [chosen]);

  const picked = chosen ?? Math.floor(t / EACH_MS) % HOOKS.length;

  return (
    <div ref={ref} className={`${styles.stepScreen} ${styles.hookScreen}`}>
      <div className={styles.hookPhone}>
        {/* The same demo video and hook drawing the product shows when you choose a style, with the hook that is picked on top */}
        <PhonePreview captionStyle="bold-highlight" hookStyle="yellow-tag" hookText={HOOKS[picked]} fontsReady={fontsReady} />
      </div>
      <div className={styles.hookOptions}>
        <span className={styles.hookLabel}>Pick a hook</span>
        {HOOKS.map((text, index) => (
          <button key={text} type="button" className={styles.hookOption} aria-pressed={index === picked} onClick={() => setChosen(index)}>
            <span className={styles.hookRing} aria-hidden="true" />
            <span>{text}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
