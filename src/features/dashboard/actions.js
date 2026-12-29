// What the dashboard's buttons ask the server to do (in the browser). Each throws an Error whose text is ready to show.
export async function deleteVideo(jobId) {
  const response = await fetch(`/api/clip-detection/jobs/${jobId}`, { method: "DELETE" }).catch(() => null);
  if (response?.ok) return;
  const result = await response?.json().catch(() => null);
  throw new Error(result?.error ?? "We couldn’t delete this video. Try again.");
}
