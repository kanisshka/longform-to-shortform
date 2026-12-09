"use client";

import { useEffect, useState } from "react";

const POLL_INTERVAL_MS = 1500;

const reframeUrl = (jobId, rank) => `/api/clip-detection/jobs/${jobId}/clips/${rank}/reframe`;

/*
  Keeps one clip's vertical video up to date on the page. Same idea as useHookJob.

  `reframe` is null until the server first answers, and then { status, ready, mode, facesFoundShare }
  (see describeReframe in runReframe.js). While the video is being made we ask again every 1.5 seconds.
  `makeReframe` asks the server to make it (or to try again). `requestFailed` is true when the server could not be reached.
*/
export function useReframeJob(jobId, rank) {
  const [reframe, setReframe] = useState(null);
  const [requestFailed, setRequestFailed] = useState(false);

  const isWaiting = reframe === null || reframe.status.state === "running";

  useEffect(() => {
    if (!isWaiting) return;
    let stopped = false;

    async function keepAsking() {
      while (!stopped) {
        try {
          const latest = await fetchJson(reframeUrl(jobId, rank));
          if (stopped) return;
          setReframe(latest);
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

  async function makeReframe() {
    setRequestFailed(false);
    try {
      setReframe(await fetchJson(reframeUrl(jobId, rank), { method: "POST" }));
    } catch {
      setRequestFailed(true);
    }
  }

  return { reframe, makeReframe, requestFailed };
}

async function fetchJson(url, options) {
  const response = await fetch(url, { cache: "no-store", ...options });
  if (!response.ok) throw new Error(`The server answered ${response.status}.`);
  return response.json();
}

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
