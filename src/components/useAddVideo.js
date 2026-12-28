"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { addVideoFile, addVideoFromLink } from "@/features/add-video/addVideo";
import { checkVideoLink } from "@/features/video-link/linkRules";
import { getVideoFileError } from "@/features/viral-clip-detection/uploadRules";

/*
  Adding a video from the dashboard: the link or file is checked, the video is downloaded or uploaded right there, and then the
  visitor goes to the tool's "choose the look" step (/create?job=…), so nothing is asked twice.
  `adding` is { label, percent? } while that is going on (percent only when it is really known), otherwise null.
  addLink and addFile throw an Error whose text is plain language, ready to show.
*/
export function useAddVideo() {
  const router = useRouter();
  const [adding, setAdding] = useState(null);

  async function run(label, work) {
    setAdding({ label });
    try {
      const { jobId, label: title } = await work();
      setAdding({ label: "Opening the next step", percent: 100 });
      router.push(`/create?job=${encodeURIComponent(jobId)}&label=${encodeURIComponent(title)}`);
    } catch (error) {
      setAdding(null);
      throw error;
    }
  }

  async function addLink(link) {
    const checked = checkVideoLink(link);
    if (checked.error) throw new Error(checked.error);
    await run("Looking up the video", () =>
      addVideoFromLink(
        checked.url,
        (percent) => setAdding({ label: "Downloading the video", percent }),
        () => setAdding({ label: "Checking your video" }),
      ),
    );
  }

  async function addFile(file) {
    const problem = getVideoFileError(file.name, file.size);
    if (problem) throw new Error(problem);
    await run("Uploading and checking your video", () => addVideoFile(file));
  }

  return { adding, addLink, addFile };
}
