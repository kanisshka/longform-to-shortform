import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import { decide, isOpen, videoIdsIn } from "./features/auth/access.js";
import { SUPABASE_KEY, SUPABASE_URL } from "./features/auth/supabaseConfig.js";
import { makeOwnershipCheck, videoIdsOf } from "./features/library/ownership.js";

const owns = makeOwnershipCheck();

// Runs before every page and request of the app: keeps the login cookies fresh, turns away anyone who is not signed in, and
// anyone asking for a video that is not theirs.
export async function proxy(request) {
  const { pathname } = request.nextUrl;
  if (isOpen(pathname)) return NextResponse.next(); // the public pages cost nothing extra

  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list, headers) {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers ?? {})) response.headers.set(key, value);
      },
    },
  });
  const { data } = await supabase.auth.getClaims(); // checked here, with the project's public key
  const userId = data?.claims?.sub;

  const verdict = decide(pathname, Boolean(userId)) ?? (userId && (await whoseVideo(request.nextUrl, userId, supabase)));
  if (!verdict) return response;
  let turnedAway;
  if (verdict.redirect) turnedAway = NextResponse.redirect(new URL(verdict.redirect, request.url));
  else if (pathname.startsWith("/api/")) turnedAway = NextResponse.json({ error: verdict.error ?? "Please log in again." }, { status: verdict.status });
  else turnedAway = NextResponse.rewrite(new URL("/no-such-page", request.url), { status: verdict.status }); // the "not found" page
  for (const cookie of response.cookies.getAll()) turnedAway.cookies.set(cookie);
  return turnedAway;
}

// null when every video the address names is theirs. Someone else's is "not found": it is not even said to exist.
async function whoseVideo({ pathname, searchParams }, userId, supabase) {
  try {
    for (const id of videoIdsIn(pathname, searchParams)) {
      if (!(await owns(userId, id, () => videoIdsOf(supabase)))) return { status: 404, error: "This video was not found." };
    }
    return null;
  } catch (error) {
    console.error(error.message);
    return { status: 503, error: "We couldn't check your videos. Please try again." };
  }
}

export const config = {
  matcher: [
    // pages (anything with a dot is a file: a picture, a font, a video)
    "/((?!api/|_next/|.*\\.).*)",
    // a video's page, whatever its address ends in
    "/clip-detection/:path*",
    // requests, except the upload: Next would pass only its first 10 MB on, so that route checks the login itself
    "/api/((?!clip-detection/jobs$).*)",
  ],
};
