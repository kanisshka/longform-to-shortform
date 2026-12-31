// Asks the server what the signed-in person may do now (see app/api/plan). Both are null when it cannot be asked: the server
// checks again before it does anything.
export async function myPlan() {
  try {
    const response = await fetch("/api/plan", { cache: "no-store" });
    if (response.ok) return await response.json();
  } catch {
    // no connection
  }
  return { account: null, line: null, offers: [] };
}

export const UPGRADE_EVENT = "upgrade";

// Opens the upgrade pop-up from anywhere in the signed-in app (the sidebar listens). `reason`: why, when a video was refused.
export const openUpgrade = (reason) => window.dispatchEvent(new CustomEvent(UPGRADE_EVENT, { detail: reason }));
