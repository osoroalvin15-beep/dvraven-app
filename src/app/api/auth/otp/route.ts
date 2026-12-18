import { NextRequest, NextResponse } from "next/server";
import { API_BASE } from "@/lib/apiConfig";

export const dynamic = "force-dynamic";

/** Requests a single-use (120s) WebSocket URL for one account. */
export async function POST(req: NextRequest) {
  const token = req.cookies.get("dv_token")?.value;
  if (!token) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const { accountId } = (await req.json().catch(() => ({}))) as { accountId?: string };
  if (!accountId || !/^[A-Za-z0-9_-]{3,64}$/.test(accountId)) {
    return NextResponse.json({ error: "bad_account" }, { status: 400 });
  }

  const upstream = await fetch(`${API_BASE}/trading/v1/options/accounts/${encodeURIComponent(accountId)}/otp`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (upstream.status === 401) {
    const res = NextResponse.json({ error: "unauthenticated" }, { status: 401 });
    res.cookies.delete("dv_token");
    return res;
  }
  const data = await upstream.json().catch(() => null);
  const url: string | undefined = data?.data?.url ?? data?.url;
  if (!upstream.ok || !url || !url.startsWith("wss://")) {
    return NextResponse.json({ error: "otp_failed" }, { status: 502 });
  }
  return NextResponse.json({ url });
}
