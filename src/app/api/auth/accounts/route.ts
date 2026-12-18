import { NextRequest, NextResponse } from "next/server";
import { API_BASE } from "@/lib/apiConfig";

export const dynamic = "force-dynamic";

/** Lists the logged-in user's trading accounts (normalised, since the provider's shape is loosely documented). */
export async function GET(req: NextRequest) {
  const token = req.cookies.get("dv_token")?.value;
  if (!token) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const upstream = await fetch(`${API_BASE}/trading/v1/options/accounts`, {
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    cache: "no-store",
  });
  if (upstream.status === 401) {
    const res = NextResponse.json({ error: "unauthenticated" }, { status: 401 });
    res.cookies.delete("dv_token");
    return res;
  }
  const raw = await upstream.json().catch(() => null);
  if (!upstream.ok || !raw) return NextResponse.json({ error: "accounts_failed" }, { status: 502 });

  const list: any[] = Array.isArray(raw) ? raw : (raw.data ?? raw.accounts ?? raw.account_list ?? []);
  const accounts = list
    .map((a) => {
      const id = String(a.account_id ?? a.accountId ?? a.loginid ?? a.id ?? "");
      const type = String(a.account_type ?? a.type ?? a.account_category ?? "").toLowerCase();
      const isVirtual =
        a.is_virtual === true || a.is_virtual === 1 || type === "demo" || type === "virtual" || id.startsWith("VR") || id.startsWith("DOT");
      return {
        loginid: id,
        isVirtual,
        currency: String(a.currency ?? "USD"),
        balance: a.balance !== undefined ? Number(a.balance) : null,
      };
    })
    .filter((a) => a.loginid);

  return NextResponse.json({ accounts });
}
