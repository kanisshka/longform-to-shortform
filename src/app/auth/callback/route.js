import { HOME, NEW_PASSWORD } from "@/features/auth/access";
import { problemFrom } from "@/features/auth/authMessages";
import { serverSupabase } from "@/features/auth/serverAuth";

/*
  GET /auth/callback
  Where Google, and the links in our emails, bring a person back. The one-time code in the address is exchanged for a login
  (only the browser that asked can do that), then the person goes on. Anything else goes to the login page, which says why.
*/
export async function GET(request) {
  const params = new URL(request.url).searchParams;
  const code = params.get("code");
  if (code) {
    const { error } = await (await serverSupabase()).auth.exchangeCodeForSession(code);
    // only our own two places: an address taken from the link could lead anywhere
    if (!error) return goTo(params.get("next") === NEW_PASSWORD ? NEW_PASSWORD : HOME);
    console.error("Sign-in could not be completed:", error.code ?? error.message);
  }
  return goTo(`/login?problem=${problemFrom(params)}`);
}

// A relative address, so it stays right behind a tunnel or proxy, where the server does not know its public name.
function goTo(path) {
  return new Response(null, { status: 303, headers: { Location: path, "Cache-Control": "no-store" } });
}
