import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { SUPABASE_KEY, SUPABASE_URL } from "./supabaseConfig.js";

// Supabase for code that runs on the server, acting as the visitor who sent the request (their cookies).
export async function serverSupabase() {
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // A page cannot write cookies. proxy.js has already refreshed them for it.
        }
      },
    },
  });
}

// Who is asking: { id, email, name, providers }, or null. providers: how they sign in ("google", "email"). The login's signature is checked; the cookie is never just believed.
export async function currentUser() {
  const { data } = await (await serverSupabase()).auth.getClaims();
  const claims = data?.claims;
  if (!claims) return null;
  const { full_name: fullName, name } = claims.user_metadata ?? {};
  return { id: claims.sub, email: claims.email ?? "", name: fullName ?? name ?? "", providers: claims.app_metadata?.providers ?? [], welcomed: Boolean(claims.user_metadata?.welcomed) };
}
