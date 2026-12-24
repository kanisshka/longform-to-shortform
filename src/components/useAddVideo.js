"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { addVideoFile, addVideoFromLink } from "@/features/add-video/addVideo";
import { checkVideoLink } from "@/features/video-link/linkRules";
import { getVideoFileError } from "@/features/viral-clip-detection/uploadRules";

/*
  Adding a video from a page that is not the tool itself (the landing page, the dashboard): the link is checked, the video is
  downloaded or uploaded right there with a progress message, and then the visitor goes to the tool's "choose the look" step
  (/create?job=…), so nothing is asked twice.
  `state` is { status: "idle" | "busy" | "error", message, percent } (percent is null until the real percentage is known).
*/
export function useAddVideo() {
  const router = useRouter();
  const [state, setState] = useState({ status: "idle", message: "", percent: null });
  const busy = state.status === "busy";

  async function run(work, startMessage) {
    setState({ status: "busy", message: startMessage, percent: null });
    try {
      const { jobId, label } = await work();
      setState({ status: "busy", message: "Done. Opening the next step", percent: 100 });
      router.push(`/create?job=${encodeURIComponent(jobId)}&label=${encodeURIComponent(label)}`);
    } catch (error) {
      setState({ status: "error", message: error.message, percent: null });
    }
  }

  function addLink(link) {
    if (busy) return;
    const checked = checkVideoLink(link);
    if (checked.error) {
      setState({ status: "error", message: checked.error, percent: null });
      return;
    }
    run(
      () =>
        addVideoFromLink(
          checked.url,
          (percent) => setState({ status: "busy", message: `Downloading the video, ${percent}%`, percent }),
          () => setState({ status: "busy", message: "Checking your video", percent: null }),
        ),
      "Looking up the video",
    );
  }

  function addFile(file) {
    if (!file || busy) return;
    const fileError = getVideoFileError(file.name, file.size);
    if (fileError) {
      setState({ status: "error", message: fileError, percent: null });
      return;
    }
    run(() => addVideoFile(file), "Uploading and checking your video");
  }

  function clearError() {
    if (state.status === "error") setState({ status: "idle", message: "", percent: null });
  }

  return { state, busy, addLink, addFile, clearError };
}
