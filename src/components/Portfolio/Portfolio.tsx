"use client";

import { useState } from "react";
import { useTradingStore } from "@/store/useTradingStore";

export default function Portfolio() {
  const [tab, setTab] = useState<"open" | "history">("open");
  const contracts = useTradingStore((s) => s.contracts);
  const currency = useTradingStore((s) => s.currency);

  const list = contracts.filter((c) => (tab === "open" ? !c.is_sold : c.is_sold));

  return (
    <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-4">
      <div className="mb-3 flex gap-2 text-sm">
        {(["open", "history"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-lg px-3 py-1 capitalize ${
              tab === t ? "bg-sky-500 text-white" : "bg-slate-800 text-slate-300"
            }`}
          >
            {t === "open" ? "Open positions" : "History"}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">
          {tab === "open" ? "No open positions." : "No completed trades yet."}
        </p>
      ) : (
        <ul className="space-y-2">
          {list.map((c) => (
            <li key={c.contract_id} className="rounded-xl bg-slate-800/70 p-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">
                  {c.contract_type === "CALL" ? "▲ Rise" : c.contract_type === "PUT" ? "▼ Fall" : c.contract_type}{" "}
                  <span className="font-normal text-slate-400">{c.symbol}</span>
                </span>
                <span
                  className={`font-mono ${
                    (c.profit ?? 0) >= 0 ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {(c.profit ?? 0) >= 0 ? "+" : ""}
                  {(c.profit ?? 0).toFixed(2)} {currency}
                </span>
              </div>
              <div className="mt-1 flex justify-between text-xs text-slate-400">
                <span>Stake {c.buy_price.toFixed(2)}</span>
                <span>
                  {c.status === "won" ? "Won" : c.status === "lost" ? "Lost" : "Running"}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
