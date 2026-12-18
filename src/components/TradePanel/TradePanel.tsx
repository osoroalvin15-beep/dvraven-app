"use client";

import { useState } from "react";
import { DURATION_UNITS, ContractSide } from "@/lib/apiConfig";
import { usePriceProposal } from "@/hooks/usePriceProposal";
import { socket } from "@/hooks/useWebSocket";
import { useTradingStore } from "@/store/useTradingStore";

const LIMITS: Record<string, { min: number; max: number }> = {
  t: { min: 1, max: 10 },
  s: { min: 15, max: 3600 },
  m: { min: 1, max: 1440 },
  h: { min: 1, max: 24 },
};

export default function TradePanel() {
  const [stake, setStake] = useState(10);
  const [duration, setDuration] = useState(5);
  const [unit, setUnit] = useState<"t" | "s" | "m" | "h">("t");
  const [busy, setBusy] = useState<ContractSide | null>(null);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const currency = useTradingStore((s) => s.currency);
  const balance = useTradingStore((s) => s.balance);
  const activeLoginid = useTradingStore((s) => s.activeLoginid);

  const rise = usePriceProposal({ side: "CALL", stake, duration, durationUnit: unit });
  const fall = usePriceProposal({ side: "PUT", stake, duration, durationUnit: unit });

  const canTrade = !!activeLoginid && balance !== null;

  async function buy(side: ContractSide) {
    const p = side === "CALL" ? rise.proposal : fall.proposal;
    if (!p || busy) return;
    setBusy(side);
    setMessage(null);
    try {
      const res = await socket.send({ buy: p.id, price: p.ask_price });
      setMessage({ type: "ok", text: `Bought #${res.buy.contract_id} for ${res.buy.buy_price} ${currency}` });
      socket.fire({ proposal_open_contract: 1, contract_id: res.buy.contract_id, subscribe: 1 });
    } catch (e: any) {
      setMessage({ type: "err", text: e?.message ?? "Purchase failed" });
    } finally {
      setBusy(null);
    }
  }

  function changeUnit(u: "t" | "s" | "m" | "h") {
    setUnit(u);
    const l = LIMITS[u];
    setDuration((d) => Math.min(Math.max(d, l.min), l.max));
  }

  const lim = LIMITS[unit];
  const stakeOk = stake > 0 && (balance === null || stake <= balance);

  return (
    <div className="space-y-3 rounded-2xl border border-white/10 bg-slate-900/80 p-4">
      <div className="grid grid-cols-2 gap-3">
        <label className="text-xs text-slate-400">
          Stake ({currency})
          <input
            type="number"
            min={1}
            step={1}
            value={stake}
            onChange={(e) => setStake(Number(e.target.value))}
            className="mt-1 w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2 text-base text-white outline-none focus:border-sky-500"
          />
        </label>
        <label className="text-xs text-slate-400">
          Duration
          <div className="mt-1 flex gap-1">
            <input
              type="number"
              min={lim.min}
              max={lim.max}
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="w-full min-w-0 rounded-lg border border-white/10 bg-slate-800 px-3 py-2 text-base text-white outline-none focus:border-sky-500"
            />
            <select
              value={unit}
              onChange={(e) => changeUnit(e.target.value as any)}
              className="rounded-lg border border-white/10 bg-slate-800 px-1 text-sm text-white"
            >
              {DURATION_UNITS.map((u) => (
                <option key={u.value} value={u.value}>
                  {u.label}
                </option>
              ))}
            </select>
          </div>
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <TradeButton
          label="Rise"
          color="bg-emerald-500 hover:bg-emerald-400"
          payout={rise.proposal?.payout}
          currency={currency}
          disabled={!canTrade || !stakeOk || !rise.proposal || !!busy}
          loading={busy === "CALL"}
          onClick={() => buy("CALL")}
        />
        <TradeButton
          label="Fall"
          color="bg-rose-500 hover:bg-rose-400"
          payout={fall.proposal?.payout}
          currency={currency}
          disabled={!canTrade || !stakeOk || !fall.proposal || !!busy}
          loading={busy === "PUT"}
          onClick={() => buy("PUT")}
        />
      </div>

      {!canTrade && (
        <p className="text-center text-xs text-amber-400">Log in or start a demo to trade.</p>
      )}
      {(rise.error || fall.error) && canTrade && (
        <p className="text-center text-xs text-amber-400">{rise.error ?? fall.error}</p>
      )}
      {message && (
        <p className={`text-center text-xs ${message.type === "ok" ? "text-emerald-400" : "text-rose-400"}`}>
          {message.text}
        </p>
      )}
    </div>
  );
}

function TradeButton(props: {
  label: string;
  color: string;
  payout?: number;
  currency: string;
  disabled: boolean;
  loading: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={props.onClick}
      disabled={props.disabled}
      className={`rounded-xl px-4 py-3 text-white transition disabled:cursor-not-allowed disabled:opacity-40 ${props.color}`}
    >
      <div className="text-lg font-bold">{props.loading ? "Buying…" : props.label}</div>
      <div className="text-xs opacity-90">
        {props.payout !== undefined ? `Payout ${props.payout.toFixed(2)} ${props.currency}` : "Fetching price…"}
      </div>
    </button>
  );
}
