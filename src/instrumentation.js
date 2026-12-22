// Runs once when the server starts. It gets the video tools ready and starts the clean-up of expired free-trial projects.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // FFmpeg and yt-dlp are downloaded if missing (only the first start takes long). A failure must not stop the server.
  const { prepareVideoTools } = await import("./features/video-tools/videoTools.js");
  await prepareVideoTools().catch((error) => console.error("Could not get the video tools:", error.message));
  const { startExpirySweep } = await import("./features/expiry/startExpirySweep.js");
  startExpirySweep();
}
