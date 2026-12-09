"use client";

import { useEffect, useState } from "react";

const POLL_INTERVAL_MS = 1500;

const hookUrl = (jobId, rank) => `/api/clip-detection/jobs/${jobId}/clips/${rank}/hook`;

/*
  Keeps one clip's hook video up to date on the page. Same idea as useClipDetectionJob.

  `hook` is null until the server first answers, and then
  { status, hooks, chosen, ready } (see describeHook in runHookOverlay.js).
  While the video is being made we ask again every 1.5 seconds. Everything comes from the server,
  so reloading the page shows a finished hook video again.

  `makeHook(choice)` asks the server to make the video (or to try again).
  Giving `choice` (0, 1 or 2) draws that one of the written hooks instead.
  `requestFailed` is true when the server could not be reached to do that.
*/
export function useHookJob(jobId, rank) {
  const [hook, setHook] = useState(null);
  const [requestFailed, setRequestFailed] = useState(false);

  const isWaiting = hook === null || hook.status.state === "running";

  useEffect(() => {
    if (!isWaiting) return;
    let stopped = false;

    async function keepAsking() {
      while (!stopped) {
        try {
          const latest = await fetchJson(hookUrl(jobId, rank));
          if (stopped) return;
          setHook(latest);
          if (latest.status.state !== "running") return;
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
  }, [isWaiting, jobId, rank]);

  async function makeHook(choice) {
    setRequestFailed(false);
    try {
      setHook(
        await fetchJson(hookUrl(jobId, rank), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(choice === undefined ? {} : { choice }),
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
