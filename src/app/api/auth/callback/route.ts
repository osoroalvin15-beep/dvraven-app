import { NextRequest, NextResponse } from "next/server";

/**
 * OAuth 2.0 redirect handler. Deriv appends acctN / tokenN / curN query params.
 * We forward them to /trade in the URL *fragment* so the tokens are never sent
 * to a server again or written to request logs; the client stores them locally.
 */
export function GET(req: NextRequest) {
  const incoming = req.nextUrl.searchParams;
  const out = new URLSearchParams();
  incoming.forEach((value, key) => {
    if (/^(acct|token|cur)\d+$/.test(key)) out.set(key, value);
  });

  const target = new URL("/trade", req.nextUrl.origin);
  if (out.toString()) target.hash = out.toString();
  const res = NextResponse.redirect(target);
  res.headers.set("Referrer-Policy", "no-referrer");
  res.headers.set("Cache-Control", "no-store");
  return res;
}
