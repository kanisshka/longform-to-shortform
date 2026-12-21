// Runs once when the server starts. It starts the clean-up of expired free-trial projects (features/expiry).
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { startExpirySweep } = await import("./features/expiry/startExpirySweep.js");
  startExpirySweep();
}
