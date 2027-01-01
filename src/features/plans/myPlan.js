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

// Takes a plan without paying (testing only). Answers like myPlan; throws the server's sentence when it is refused.
export async function choosePlan(plan) {
  const response = await fetch("/api/plan", { method: "POST", body: JSON.stringify({ plan }) });
  const answer = await response.json();
  if (!response.ok) throw new Error(answer.error);
  return answer;
}

// A plan picked on the home page before signing in: remembered in this tab until the tool opens.
const CHOSEN = "clipscaler:chosen-plan";
export const rememberPlan = (name) => sessionStorage.setItem(CHOSEN, name);
export function takeChosenPlan() {
  const name = sessionStorage.getItem(CHOSEN);
  sessionStorage.removeItem(CHOSEN);
  return name;
}

export const UPGRADE_EVENT = "upgrade";

// Opens the upgrade pop-up from anywhere in the signed-in app (the sidebar listens). `reason`: why, when a video was refused.
export const openUpgrade = (reason) => window.dispatchEvent(new CustomEvent(UPGRADE_EVENT, { detail: reason }));
