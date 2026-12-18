import { NextRequest, NextResponse } from "next/server";

/**
 * OAuth 2.0 redirect target registered with Deriv. It only forwards the one-time
 * `code`/`state` (or `error`) to the client page, which holds the PKCE verifier.
 */
export function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const out = new URLSearchParams();
  for (const key of ["code", "state", "error", "error_description"]) {
    const v = q.get(key);
    if (v) out.set(key, v.slice(0, 2000));
  }
  // Behind Render's proxy nextUrl.origin can be internal; prefer forwarded headers.
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? req.nextUrl.host;
  const proto = req.headers.get("x-forwarded-proto") ?? "https";
  const target = new URL(`/auth/callback?${out.toString()}`, `${proto}://${host}`);
  const res = NextResponse.redirect(target);
  res.headers.set("Referrer-Policy", "no-referrer");
  res.headers.set("Cache-Control", "no-store");
  return res;
}
