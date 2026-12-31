import { tidyRecords } from "../library/record.js";
import { sweepExpiredJobs } from "./trialExpiry.js";

const EVERY_MS = 30 * 60 * 1000;

// Starts the clean-up that runs when the server starts and then every 30 minutes, so expired files go even when nobody opens the page.
// Safe to call more than once (the dev server reloads its code): only one timer ever runs.
export function startExpirySweep() {
  if (globalThis.__expirySweepStarted) return;
  globalThis.__expirySweepStarted = true;

  const sweep = async () => {
    await sweepExpiredJobs()
      .then((count) => count > 0 && console.log(`Expired ${count} free-trial project(s).`))
      .catch((error) => console.error("The expiry clean-up failed:", error));
    await tidyRecords().catch((error) => console.error("The database could not be tidied:", error.message));
  };
  sweep();
  setInterval(sweep, EVERY_MS).unref();
}
