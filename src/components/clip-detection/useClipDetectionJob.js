"use client";

import { useEffect, useState } from "react";

const POLL_INTERVAL_MS = 1500;

const jobUrl = (jobId) => `/api/clip-detection/jobs/${jobId}`;

/*
  Keeps one video's status up to date on the page.

  `job` is null until the server first answers, and then { status, result, shorts }
  (see the route in app/api/clip-detection/jobs/[jobId]). While the video is being
  processed we ask again every 1.5 seconds. Everything comes from the server, so
  reloading the page, or coming back later, shows the same thing.

  `startJob` asks the server to start (or restart) finding the clips.
  `startFailed` is true when the server could not be reached to do that.
*/
export function useClipDetectionJob(jobId) {
  const [job, setJob] = useState(null);
  const [startFailed, setStartFailed] = useState(false);

  // Nothing more to wait for once the video is done (and its shorts are made), failed, or was never started.
  const isWaiting = job === null || job.status.state === "running" || isMakingShorts(job);

  useEffect(() => {
    if (!isWaiting) return;
    let stopped = false;

    async function keepAsking() {
      while (!stopped) {
        try {
          const latest = await fetchJson(jobUrl(jobId));
          if (stopped) return;
          setJob(latest);
          if (latest.status.state !== "running" && !isMakingShorts(latest)) return;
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
  }, [isWaiting, jobId]);

  async function startJob() {
    setStartFailed(false);
    try {
      setJob(await fetchJson(jobUrl(jobId), { method: "POST" }));
    } catch {
      setStartFailed(true);
    }
  }

  return { job, startJob, startFailed };
}

// The clips are found, but the shorts of "Create shorts" are still being made.
function isMakingShorts(job) {
  return job.status.state === "done" && job.shorts?.state === "running";
}

async function fetchJson(url, options) {
  const response = await fetch(url, { cache: "no-store", ...options });
  if (!response.ok) throw new Error(`The server answered ${response.status}.`);
  return response.json();
}

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
