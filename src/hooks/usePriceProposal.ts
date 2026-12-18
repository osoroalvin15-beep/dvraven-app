"use client";

import { useEffect, useRef, useState } from "react";
import { socket } from "./useWebSocket";
import { useTradingStore } from "@/store/useTradingStore";
import { ContractSide } from "@/lib/apiConfig";

export interface Proposal {
  id: string;
  ask_price: number;
  payout: number;
  longcode: string;
  spot: number;
}

interface Params {
  side: ContractSide;
  stake: number;
  duration: number;
  durationUnit: "t" | "s" | "m" | "h";
}

/** Streams a live payout quote for the selected contract. */
export function usePriceProposal({ side, stake, duration, durationUnit }: Params) {
  const symbol = useTradingStore((s) => s.symbol);
  const currency = useTradingStore((s) => s.currency);
  const status = useTradingStore((s) => s.status);
  const activeLoginid = useTradingStore((s) => s.activeLoginid);
  const connectedAs = useTradingStore((s) => s.connectedAs);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [error, setError] = useState<string | null>(null);
  const subId = useRef<string | null>(null);

  useEffect(() => {
    if (status !== "open" || !activeLoginid || connectedAs !== activeLoginid || !(stake > 0) || !(duration > 0)) {
      setProposal(null);
      return;
    }
    setError(null);
    let cancelled = false;

    const off = socket.subscribe((msg) => {
      if (msg.msg_type !== "proposal" || !msg.proposal) return;
      if ((msg.echo_req?.underlying_symbol ?? msg.echo_req?.symbol) !== symbol || msg.echo_req?.contract_type !== side) return;
      if (cancelled) return;
      subId.current = msg.subscription?.id ?? subId.current;
      const p = msg.proposal;
      setProposal({
        id: p.id,
        ask_price: Number(p.ask_price),
        payout: Number(p.payout),
        longcode: p.longcode,
        spot: Number(p.spot),
      });
    });

    const timer = setTimeout(() => {
      socket
        .send({
          proposal: 1,
          subscribe: 1,
          amount: stake,
          basis: "stake",
          contract_type: side,
          currency,
          duration,
          duration_unit: durationUnit,
          underlying_symbol: symbol,
        })
        .catch((e) => !cancelled && (setProposal(null), setError(e?.message ?? "Price unavailable")));
    }, 250); // debounce input changes

    return () => {
      cancelled = true;
      clearTimeout(timer);
      off();
      if (subId.current) socket.fire({ forget: subId.current });
      subId.current = null;
    };
  }, [symbol, side, stake, duration, durationUnit, currency, status, activeLoginid, connectedAs]);

  return { proposal, error };
}
