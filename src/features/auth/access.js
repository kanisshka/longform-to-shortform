// Who may open what (proxy.js asks here). Everything needs a login unless it is listed, so a page added later is protected
// without anyone having to remember it.

export const HOME = "/dashboard";
export const NEW_PASSWORD = "/login/new-password";

const OPEN = ["/", "/about", "/terms", "/privacy", "/auth/callback"];

// The videos an address is about: /clip-detection/<id>, /api/clip-detection/jobs/<id>/…, /create?job=<id>. Whatever stands
// there must be one of the visitor's own videos, so anything odd (another spelling of an id, say) is refused too.
export function videoIdsIn(pathname, searchParams) {
  if (pathname === "/create") return searchParams.getAll("job").filter(Boolean);
  if (pathname === "/api/clip-detection/jobs/from-link") return [];
  const found = pathname.match(/^\/(?:clip-detection|api\/clip-detection\/jobs)\/([^/]+)/);
  return found ? [found[1]] : [];
}

export function isOpen(pathname) {
  return OPEN.includes(pathname);
}

// null: let the request through. { redirect }: send the browser there. { status }: refuse the request.
export function decide(pathname, signedIn) {
  if (isOpen(pathname)) return null;
  if (pathname === "/login") return signedIn ? { redirect: HOME } : null;
  if (signedIn) return null;
  return pathname.startsWith("/api/") ? { status: 401 } : { redirect: "/login" };
}
