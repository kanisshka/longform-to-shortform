"use client";

import { useEffect, useState } from "react";

/*
  Loads the free fonts that ship with the project (served by /api/fonts) into the browser, under the family names the caption
  styles use. The preview is painted with them, so its text is the same as in the final video. They load once per page visit.
  Returns true when they are ready to paint with.
*/
let loading = null;

function loadFonts() {
  loading ??= fetch("/api/fonts")
    .then((response) => response.json())
    .then((fonts) =>
      Promise.all(
        fonts.map(async ({ family, file }) => {
          const face = new FontFace(family, `url(/api/fonts/${file})`);
          document.fonts.add(await face.load());
        }),
      ),
    )
    .then(() => true)
    .catch(() => {
      loading = null; // try again on the next visit to the page
      return false;
    });
  return loading;
}

export function useBundledFonts() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let stopped = false;
    loadFonts().then((ok) => !stopped && setReady(ok));
    return () => {
      stopped = true;
    };
  }, []);
  return ready;
}
