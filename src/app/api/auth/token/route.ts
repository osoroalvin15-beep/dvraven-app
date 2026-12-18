import { NextRequest, NextResponse } from "next/server";
import { APP_ID, REDIRECT_PATH, TOKEN_URL } from "@/lib/apiConfig";

export const dynamic = "force-dynamic";

/** Exchanges the authorization code (+ PKCE verifier) for an access token, stored in an httpOnly cookie. */
export async function POST(req: NextRequest) {
  let body: { code?: string; code_verifier?: string; redirect_uri?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const { code, code_verifier, redirect_uri } = body;
  if (!code || !code_verifier || !redirect_uri || !APP_ID) {
    return NextResponse.json({ error: "missing_params" }, { status: 400 });
  }
  // The redirect URI must be our own callback on the same origin that called us.
  const origin = req.headers.get("origin");
  if (!origin || redirect_uri !== `${origin}${REDIRECT_PATH}`) {
    return NextResponse.json({ error: "bad_redirect_uri" }, { status: 400 });
  }

  const upstream = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: APP_ID,
      code,
      code_verifier,
      redirect_uri,
    }),
    cache: "no-store",
  });
  const data = await upstream.json().catch(() => ({}));
  if (!upstream.ok || !data.access_token) {
    return NextResponse.json(
      { error: data.error ?? "token_exchange_failed", error_description: data.error_description },
      { status: 400 }
    );
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set("dv_token", data.access_token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: Math.max(60, Number(data.expires_in) || 3600),
  });
  return res;
}
