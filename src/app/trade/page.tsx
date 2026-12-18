"use client";

import Navbar from "@/components/Navbar/Navbar";
import Chart from "@/components/Chart/Chart";
import TradePanel from "@/components/TradePanel/TradePanel";
import Portfolio from "@/components/Portfolio/Portfolio";
import { useTradingSession } from "@/hooks/useTradingSession";
import { useTradingStore } from "@/store/useTradingStore";

export default function TradePage() {
  useTradingSession();

  const symbols = useTradingStore((s) => s.symbols);
  const symbol = useTradingStore((s) => s.symbol);
  const setSymbol = useTradingStore((s) => s.setSymbol);
  const lastTick = useTradingStore((s) => s.lastTick);

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <Navbar />
      <main className="mx-auto grid w-full max-w-6xl flex-1 gap-3 p-3 lg:grid-cols-[1fr_340px]">
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <select
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white"
            >
              {Array.from(new Set(symbols.map((s) => s.group))).map((g) => (
                <optgroup key={g} label={g}>
                  {symbols.filter((s) => s.group === g).map((s) => (
                    <option key={s.symbol} value={s.symbol}>
                      {s.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <span className="font-mono text-xl font-semibold text-white">
              {lastTick ? lastTick.price.toFixed(lastTick.price < 100 ? 4 : 2) : "—"}
            </span>
          </div>
          <div className="h-[340px] overflow-hidden rounded-2xl border border-white/10 bg-slate-900/60 lg:h-[480px]">
            <Chart />
          </div>
        </section>

        <aside className="flex flex-col gap-3">
          <TradePanel />
          <Portfolio />
          <p className="px-1 text-[11px] leading-snug text-slate-500">
            Trading derivatives carries a high level of risk and you can lose your entire stake. Practise on a demo
            account first.
          </p>
        </aside>
      </main>
    </div>
  );
}
