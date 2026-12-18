"use client";

import { useEffect, useRef, useState } from "react";
import {
  createChart,
  IChartApi,
  ISeriesApi,
  UTCTimestamp,
  ColorType,
} from "lightweight-charts";
import { useTradingStore } from "@/store/useTradingStore";

export default function Chart() {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const lineRef = useRef<ISeriesApi<"Area"> | null>(null);
  const loaded = useRef({ symbol: "", len: 0 });
  const [mode, setMode] = useState<"candles" | "line">("candles");

  const candles = useTradingStore((s) => s.candles);
  const symbol = useTradingStore((s) => s.symbol);

  // Create chart once.
  useEffect(() => {
    if (!containerRef.current) return;
    const chart = createChart(containerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "#8b93a7",
      },
      grid: {
        vertLines: { color: "rgba(255,255,255,0.04)" },
        horzLines: { color: "rgba(255,255,255,0.04)" },
      },
      rightPriceScale: { borderColor: "rgba(255,255,255,0.08)" },
      timeScale: { borderColor: "rgba(255,255,255,0.08)", timeVisible: true, secondsVisible: false },
      crosshair: { mode: 1 },
      autoSize: true,
    });
    candleRef.current = chart.addCandlestickSeries({
      upColor: "#22c55e",
      downColor: "#ef4444",
      borderVisible: false,
      wickUpColor: "#22c55e",
      wickDownColor: "#ef4444",
    });
    lineRef.current = chart.addAreaSeries({
      lineColor: "#38bdf8",
      topColor: "rgba(56,189,248,0.35)",
      bottomColor: "rgba(56,189,248,0)",
      lineWidth: 2,
      visible: false,
    });
    chartRef.current = chart;
    return () => {
      chart.remove();
      chartRef.current = null;
    };
  }, []);

  // Toggle series visibility.
  useEffect(() => {
    candleRef.current?.applyOptions({ visible: mode === "candles" });
    lineRef.current?.applyOptions({ visible: mode === "line" });
  }, [mode]);

  // Feed data: full reload on symbol change / history load, incremental otherwise.
  useEffect(() => {
    const cs = candleRef.current;
    const ls = lineRef.current;
    if (!cs || !ls) return;
    if (candles.length === 0) {
      cs.setData([]);
      ls.setData([]);
      loaded.current = { symbol, len: 0 };
      return;
    }
    const toTime = (t: number) => t as UTCTimestamp;
    const needsReload =
      loaded.current.symbol !== symbol ||
      loaded.current.len === 0 ||
      Math.abs(candles.length - loaded.current.len) > 1;

    if (needsReload) {
      cs.setData(candles.map((c) => ({ ...c, time: toTime(c.time) })));
      ls.setData(candles.map((c) => ({ time: toTime(c.time), value: c.close })));
      chartRef.current?.timeScale().fitContent();
    } else {
      const last = candles[candles.length - 1];
      cs.update({ ...last, time: toTime(last.time) });
      ls.update({ time: toTime(last.time), value: last.close });
    }
    loaded.current = { symbol, len: candles.length };
  }, [candles, symbol]);

  return (
    <div className="relative h-full w-full">
      <div className="absolute right-2 top-2 z-10 flex gap-1 rounded-lg bg-black/40 p-1 text-xs backdrop-blur">
        {(["candles", "line"] as const).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`rounded-md px-2 py-1 capitalize transition ${
              mode === m ? "bg-sky-500 text-white" : "text-slate-300 hover:bg-white/10"
            }`}
          >
            {m}
          </button>
        ))}
      </div>
      <div ref={containerRef} className="h-full w-full" />
    </div>
  );
}
