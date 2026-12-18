"use client";

import Link from "next/link";
import { useTradingStore } from "@/store/useTradingStore";
import { APP_NAME } from "@/lib/apiConfig";
import { logout, selectAccount } from "@/hooks/useTradingSession";
import { startLogin } from "@/lib/pkce";

export default function Navbar() {
  const accounts = useTradingStore((s) => s.accounts);
  const activeLoginid = useTradingStore((s) => s.activeLoginid);
  const balance = useTradingStore((s) => s.balance);
  const currency = useTradingStore((s) => s.currency);
  const status = useTradingStore((s) => s.status);

  const active = accounts.find((a) => a.loginid === activeLoginid);
  const demo = accounts.find((a) => a.isVirtual);
  const real = accounts.find((a) => !a.isVirtual);

  return (
    <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-white/10 bg-slate-950/90 px-3 py-2 backdrop-blur">
      <Link href="/" className="flex items-center gap-2 font-bold text-white">
        <span className="text-sky-400">🪶</span> {APP_NAME}
        <span
          title={status}
          className={`h-2 w-2 rounded-full ${
            status === "open" ? "bg-emerald-400" : status === "connecting" ? "bg-amber-400" : "bg-rose-500"
          }`}
        />
      </Link>

      {active ? (
        <div className="flex items-center gap-2 text-sm">
          <div className="flex rounded-lg bg-slate-800 p-0.5 text-xs">
            <button
              disabled={!demo}
              onClick={() => demo && selectAccount(demo.loginid)}
              className={`rounded-md px-2 py-1 ${active.isVirtual ? "bg-sky-500 text-white" : "text-slate-300"} disabled:opacity-40`}
            >
              Demo
            </button>
            <button
              disabled={!real}
              onClick={() => real && selectAccount(real.loginid)}
              className={`rounded-md px-2 py-1 ${!active.isVirtual ? "bg-emerald-500 text-white" : "text-slate-300"} disabled:opacity-40`}
            >
              Real
            </button>
          </div>
          <span className="font-mono text-white">
            {balance === null ? "…" : balance.toFixed(2)} <span className="text-slate-400">{currency}</span>
          </span>
          <button onClick={() => logout()} className="text-xs text-slate-400 hover:text-white">
            Log out
          </button>
        </div>
      ) : (
        <button onClick={() => startLogin()} className="rounded-lg bg-sky-500 px-3 py-1.5 text-sm font-semibold text-white hover:bg-sky-400">Log in</button>
      )}
    </header>
  );
}
