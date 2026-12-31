// What a person reads when signing in does not work. Supabase's own words are not shown.
// Each is kept short enough for one line under the login form, which has no height to spare.

const BY_CODE = {
  invalid_credentials: "Wrong email or password. Or did you sign up with Google?",
  email_not_confirmed: "Confirm your email first: open the link we sent you.",
  user_already_exists: "That email already has an account. Log in instead.",
  weak_password: "Use a password with at least 8 characters.",
  same_password: "That is your current password. Choose a different one.",
  email_address_not_authorized: "We can’t email that address yet. Use Google for now.",
  email_address_invalid: "That email address isn’t accepted. Check it and try again.",
  over_email_send_rate_limit: "Too many emails just now. Wait a while and try again.",
  over_request_rate_limit: "Too many tries. Wait a few minutes and try again.",
  signup_disabled: "New sign-ups are closed for now.",
};

export function plainError(error) {
  return BY_CODE[error?.code] ?? "That didn’t work. Check your connection and try again.";
}

// Why /auth/callback sent someone back to the login page (?problem=…).
const PROBLEMS = {
  cancelled: "Google sign-in was cancelled. Try again.",
  expired: "That link has expired. Ask for a new one.",
  link: "That link didn’t sign you in. Try logging in.",
};

export function problemText(name) {
  return Object.hasOwn(PROBLEMS, name ?? "") ? PROBLEMS[name] : "";
}

// Which of those applies to what came back to /auth/callback.
export function problemFrom(params) {
  if (params.get("error_code") === "otp_expired") return "expired";
  if (params.get("error") === "access_denied") return "cancelled";
  return "link";
}
