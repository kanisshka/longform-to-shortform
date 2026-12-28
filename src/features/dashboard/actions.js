// What the dashboard's buttons ask the server to do (in the browser). Each throws an Error whose text is ready to show.
export async function deleteVideo(jobId) {
  const response = await fetch(`/api/clip-detection/jobs/${jobId}`, { method: "DELETE" }).catch(() => null);
  if (response?.ok) return;
  const result = await response?.json().catch(() => null);
  throw new Error(result?.error ?? "We couldn’t delete this video. Try again.");
}

export async function downloadShort(jobId, rank) {
  const address = `/api/clip-detection/jobs/${jobId}/clips/${rank}/final/video?download=1`;
  // one byte first: a file that has gone (expired, being made again) must say so, not save an error page as the video
  const response = await fetch(address, { headers: { Range: "bytes=0-0" } }).catch(() => null);
  if (!response?.ok) throw new Error("The download didn’t start. Try again.");

  const link = document.createElement("a");
  link.href = address;
  link.download = "";
  link.click();
}
