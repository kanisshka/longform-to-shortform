/*
  Signing in and out, from the browser. Supabase's library is only fetched when one of these is first used, so no page carries
  it just by being opened. Each throws an Error whose text is plain language, ready to show.
*/
import { HOME, NEW_PASSWORD } from "./access.js";
import { plainError } from "./authMessages.js";
import { SUPABASE_KEY, SUPABASE_URL } from "./supabaseConfig.js";

async function auth() {
  const { createBrowserClient } = await import("@supabase/ssr");
  return createBrowserClient(SUPABASE_URL, SUPABASE_KEY).auth;
}

// Where Google and the emailed links come back to (app/auth/callback/route.js).
const callback = (next = HOME) => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

async function run(request) {
  const { data, error } = await request(await auth());
  if (error) throw new Error(plainError(error));
  return data;
}

// Leaves the page for Google's. select_account: after logging out, Google asks which account instead of reusing the last one.
export const signInWithGoogle = () =>
  run((a) => a.signInWithOAuth({ provider: "google", options: { redirectTo: callback(), queryParams: { prompt: "select_account" } } }));

export const signInWithPassword = (email, password) => run((a) => a.signInWithPassword({ email, password }));

// true: signed in at once. false: a link to confirm the address has been emailed.
export const signUp = async (email, password) =>
  Boolean((await run((a) => a.signUp({ email, password, options: { emailRedirectTo: callback() } }))).session);

export const resendSignUp = (email) => run((a) => a.resend({ type: "signup", email, options: { emailRedirectTo: callback() } }));

export const sendPasswordReset = (email) => run((a) => a.resetPasswordForEmail(email, { redirectTo: callback(NEW_PASSWORD) }));

export const setNewPassword = (password) => run((a) => a.updateUser({ password }));

// Remembers on the account that the welcome pop-up has been shown, so it comes once, on any device.
export async function markWelcomed() {
  await run((a) => a.updateUser({ data: { welcomed: true } }));
  await run((a) => a.refreshSession()); // so the server sees it at once
}

// Signs this browser out (not the person's other devices), and goes to the landing page.
export async function signOut() {
  await (await auth()).signOut({ scope: "local" });
  // a full load on purpose, so nothing of the person who just left stays in the page
  window.location.assign("/");
}
