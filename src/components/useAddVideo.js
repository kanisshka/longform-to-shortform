"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { addVideoFile, addVideoFromLink } from "@/features/add-video/addVideo";
import { openUpgrade } from "@/features/plans/myPlan";
import { isPlanRefusal } from "@/features/plans/planRules";
import { friendlyVideoTitle } from "@/features/video-title/videoTitle";
import { checkVideoLink } from "@/features/video-link/linkRules";
import { getVideoFileError } from "@/features/viral-clip-detection/uploadRules";

/*
  Adding a video from the dashboard: the link or file is checked, the video is downloaded or uploaded right there, and then the
  visitor goes to the tool's "choose the look" step (/create?job=…), so nothing is asked twice.
  `adding` is the loading screen's first step while that is going on, as Progress.jsx takes it ({ percent: 0, step: 0, title?,
  note }), otherwise null. The note says how far the download or upload is. `waiting` is set while the server has not answered a
  link yet: the button says "Starting" and the page stays as it is (`atOnce` shows the loading screen without that wait).
  addLink and addFile throw an Error whose text is plain language, ready to show.
*/
export function useAddVideo() {
  const router = useRouter();
  const [adding, setAdding] = useState(null);

  const show = (note, more) => setAdding({ percent: 0, step: 0, note, ...more });

  async function run(work) {
    try {
      const { jobId, label: title } = await work();
      show("Opening the next step", { title });
      router.push(`/create?job=${encodeURIComponent(jobId)}&label=${encodeURIComponent(title)}`);
    } catch (error) {
      setAdding(null);
      if (isPlanRefusal(error.message)) openUpgrade(error.message);
      throw error;
    }
  }

  async function addLink(link, { atOnce = false } = {}) {
    const checked = checkVideoLink(link);
    if (checked.error) throw new Error(checked.error);
    show("Looking up the video", { waiting: !atOnce });
    await run(() =>
      addVideoFromLink(
        checked.url,
        (percent) => show(`Downloading ${percent}%`),
        () => show("Checking your video"),
      ),
    );
  }

  async function addFile(file) {
    const problem = getVideoFileError(file.name, file.size);
    if (problem) throw new Error(problem);
    const note = (text) => show(text, { title: friendlyVideoTitle(file.name, Infinity) });
    note("Uploading 0%");
    await run(() =>
      addVideoFile(
        file,
        (percent) => note(`Uploading ${percent}%`),
        () => note("Checking your video"),
      ),
    );
  }

  return { adding, addLink, addFile };
}
