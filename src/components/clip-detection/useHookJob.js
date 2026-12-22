"use client";

import { useEffect, useState } from "react";

const POLL_INTERVAL_MS = 1500;

// `kind` is "hook" (the clip with a hook) or "final" (the vertical clip with a hook): both answer with the same kind of data.
const hookUrl = (jobId, rank, kind) => `/api/clip-detection/jobs/${jobId}/clips/${rank}/${kind}`;

/*
  Keeps one clip's hook video up to date on the page. Same idea as useClipDetectionJob.

  `hook` is null until the server first answers, and then
  { status, hooks, chosen, ready } (see describeHook in runHookOverlay.js).
  While the video is being made we ask again every 1.5 seconds. Everything comes from the server,
  so reloading the page shows a finished hook video again.

  `makeHook(choice, looks)` asks the server to make the video (or to try again).
  Giving `choice` (0, 1 or 2) draws that one of the written hooks instead. `looks` is optional: { captionStyle } (a style id
  or "off") and { hookStyle } (a style id) draw the final short with that look.
  `requestFailed` is true when the server could not be reached to do that.
*/
export function useHookJob(jobId, rank, kind = "hook", { keepWatching = false } = {}) {
  const [hook, setHook] = useState(null);
  const [requestFailed, setRequestFailed] = useState(false);

  // `keepWatching` is true when "Create shorts" is making this clip now, or has made it: what we last heard may still say "idle", so
  // ask until it says otherwise. Clips waiting for their turn don't ask again and again: with 30 of them that would never stop.
  const isWaiting = hook === null || hook.status.state === "running" || (keepWatching && hook.status.state === "idle");

  useEffect(() => {
    if (!isWaiting) return;
    let stopped = false;

    async function keepAsking() {
      while (!stopped) {
        try {
          const latest = await fetchJson(hookUrl(jobId, rank, kind));
          if (stopped) return;
          setHook(latest);
          if (latest.status.state !== "running" && !(keepWatching && latest.status.state === "idle")) return;
        } catch {
          // The server didn't answer. Wait, then ask again.
        }
        await sleep(POLL_INTERVAL_MS);
      }
    }

    keepAsking();
    return () => {
      stopped = true;
    };
  }, [isWaiting, jobId, rank, kind, keepWatching]);

  async function makeHook(choice, { captionStyle, hookStyle, hookPosition, captionPosition } = {}) {
    setRequestFailed(false);
    try {
      setHook(
        await fetchJson(hookUrl(jobId, rank, kind), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(choice !== undefined && { choice }),
            ...(captionStyle !== undefined && { captionStyle }),
            ...(hookStyle !== undefined && { hookStyle }),
            ...(hookPosition !== undefined && { hookPosition }),
            ...(captionPosition !== undefined && { captionPosition }),
          }),
        }),
      );
    } catch {
      setRequestFailed(true);
    }
  }

  return { hook, makeHook, requestFailed };
}

async function fetchJson(url, options) {
  const response = await fetch(url, { cache: "no-store", ...options });
  if (!response.ok) throw new Error(`The server answered ${response.status}.`);
  return response.json();
}

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
