"use client";

import { useEffect } from "react";
import { socket, useWebSocket } from "./useWebSocket";
import { Account, useTradingStore } from "@/store/useTradingStore";

const STORAGE_KEY = "dvraven.accounts";
const ACTIVE_KEY = "dvraven.active";
const CANDLE_SECONDS = 60;

export function loadStoredAccounts(): Account[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

export function storeAccounts(accounts: Account[], active?: string) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts));
    if (active) localStorage.setItem(ACTIVE_KEY, active);
  } catch {}
}

export function clearSession() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(ACTIVE_KEY);
  } catch {}
}

/**
 * Wires the whole trading session: connection, authorize, balance stream,
 * tick + candle stream for the selected symbol, and contract updates.
 */
export function useTradingSession() {
  useWebSocket();
  const status = useTradingStore((s) => s.status);
  const symbol = useTradingStore((s) => s.symbol);
  const activeLoginid = useTradingStore((s) => s.activeLoginid);

  // Restore accounts from storage once.
  useEffect(() => {
    const accounts = loadStoredAccounts();
    if (!accounts.length) return;
    const saved = localStorage.getItem(ACTIVE_KEY);
    const active = accounts.find((a) => a.loginid === saved) ?? accounts.find((a) => a.isVirtual) ?? accounts[0];
    useTradingStore.getState().setAccounts(accounts);
    useTradingStore.getState().setActive(active.loginid);
  }, []);

  // Authorize whenever the connection opens or the active account changes.
  useEffect(() => {
    if (status !== "open" || !activeLoginid) return;
    const { accounts, setBalance } = useTradingStore.getState();
    const acct = accounts.find((a) => a.loginid === activeLoginid);
    if (!acct) return;
    let cancelled = false;
    socket
      .send({ authorize: acct.token })
      .then(() => {
        if (cancelled) return;
        try {
          localStorage.setItem(ACTIVE_KEY, acct.loginid);
        } catch {}
        socket.fire({ forget_all: "balance" });
        socket.fire({ balance: 1, subscribe: 1 });
        socket.fire({ proposal_open_contract: 1, subscribe: 1 });
        setBalance(0, acct.currency);
      })
      .catch(() => {
        // Invalid / revoked token: drop this account.
        const rest = useTradingStore.getState().accounts.filter((a) => a.loginid !== acct.loginid);
        storeAccounts(rest);
        useTradingStore.getState().setAccounts(rest);
        useTradingStore.setState({ activeLoginid: rest[0]?.loginid ?? null });
      });
    return () => {
      cancelled = true;
    };
  }, [status, activeLoginid]);

  // Global message router.
  useEffect(() => {
    return socket.subscribe((msg) => {
      const st = useTradingStore.getState();
      switch (msg.msg_type) {
        case "balance":
          if (msg.balance) st.setBalance(Number(msg.balance.balance), msg.balance.currency);
          break;
        case "tick": {
          if (msg.tick?.symbol !== st.symbol) break;
          const time = msg.tick.epoch as number;
          const price = Number(msg.tick.quote);
          st.pushTick({ time, price });
          const bucket = Math.floor(time / CANDLE_SECONDS) * CANDLE_SECONDS;
          const last = st.candles[st.candles.length - 1];
          if (last && last.time === bucket) {
            st.upsertCandle({
              ...last,
              high: Math.max(last.high, price),
              low: Math.min(last.low, price),
              close: price,
            });
          } else {
            st.upsertCandle({ time: bucket, open: price, high: price, low: price, close: price });
          }
          break;
        }
        case "proposal_open_contract": {
          const c = msg.proposal_open_contract;
          if (!c?.contract_id) break;
          const sold = !!c.is_sold;
          st.upsertContract({
            contract_id: c.contract_id,
            symbol: c.underlying,
            contract_type: c.contract_type,
            buy_price: Number(c.buy_price),
            payout: Number(c.payout ?? 0),
            profit: Number(c.profit ?? 0),
            is_sold: sold,
            status: sold ? (Number(c.profit) >= 0 ? "won" : "lost") : "open",
            longcode: c.longcode,
            entry_spot: c.entry_tick ? Number(c.entry_tick) : undefined,
            current_spot: c.current_spot ? Number(c.current_spot) : undefined,
            purchase_time: c.purchase_time,
          });
          break;
        }
      }
    });
  }, []);

  // Subscribe to history + live ticks for the selected symbol.
  useEffect(() => {
    if (status !== "open") return;
    let cancelled = false;
    let subId: string | null = null;
    const st = useTradingStore.getState();
    st.resetMarket();

    (async () => {
      try {
        const hist = await socket.send({
          ticks_history: symbol,
          adjust_start_time: 1,
          count: 300,
          end: "latest",
          style: "candles",
          granularity: CANDLE_SECONDS,
        });
        if (cancelled) return;
        const candles = (hist.candles ?? []).map((c: any) => ({
          time: c.epoch,
          open: Number(c.open),
          high: Number(c.high),
          low: Number(c.low),
          close: Number(c.close),
        }));
        const ticks = candles.map((c: any) => ({ time: c.time, price: c.close }));
        useTradingStore.getState().setHistory(ticks, candles);

        const sub = await socket.send({ ticks: symbol, subscribe: 1 });
        subId = sub.subscription?.id ?? null;
        if (cancelled && subId) socket.fire({ forget: subId });
      } catch {
        /* surfaced via connection status; reconnect will retry */
      }
    })();

    return () => {
      cancelled = true;
      if (subId) socket.fire({ forget: subId });
    };
  }, [status, symbol]);
}
