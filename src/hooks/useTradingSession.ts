"use client";

import { useEffect } from "react";
import { socket } from "./useWebSocket";
import { Account, useTradingStore } from "@/store/useTradingStore";
import { SymbolDef } from "@/lib/apiConfig";

const ACTIVE_KEY = "dvraven.active";
const CANDLE_SECONDS = 60;

export async function logout() {
  try {
    await fetch("/api/auth/logout", { method: "POST" });
  } catch {}
  try {
    localStorage.removeItem(ACTIVE_KEY);
  } catch {}
  useTradingStore.setState({ accounts: [], activeLoginid: null, balance: null, contracts: [] });
  socket.setTarget(null);
}

export function selectAccount(loginid: string) {
  try {
    localStorage.setItem(ACTIVE_KEY, loginid);
  } catch {}
  useTradingStore.getState().setActive(loginid);
}

function parseSymbols(list: any[]): SymbolDef[] {
  return list
    .filter((s) => !s.is_trading_suspended)
    .map((s) => {
      const id = String(s.underlying_symbol ?? s.symbol ?? "");
      return {
        symbol: id,
        name: String(s.underlying_symbol_name ?? s.display_name ?? id),
        group: String(s.market_display_name ?? s.market ?? "Other"),
      };
    })
    .filter((s) => s.symbol);
}

/**
 * Wires the whole trading session: login check, connection (public or per-account OTP),
 * symbols, balance, tick + candle stream and contract updates.
 */
export function useTradingSession() {
  const status = useTradingStore((s) => s.status);
  const symbol = useTradingStore((s) => s.symbol);
  const activeLoginid = useTradingStore((s) => s.activeLoginid);
  const connectedAs = useTradingStore((s) => s.connectedAs);
  const authChecked = useTradingStore((s) => s.authChecked);

  // 1) Who is logged in? (token lives in an httpOnly cookie; the server tells us the accounts.)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await fetch("/api/auth/accounts", { cache: "no-store" });
        if (r.ok) {
          const { accounts } = (await r.json()) as { accounts: Account[] };
          if (!cancelled && accounts.length) {
            const saved = localStorage.getItem(ACTIVE_KEY);
            const active = accounts.find((a) => a.loginid === saved) ?? accounts.find((a) => a.isVirtual) ?? accounts[0];
            useTradingStore.getState().setAccounts(accounts);
            useTradingStore.getState().setActive(active.loginid);
            if (active.balance != null) useTradingStore.getState().setBalance(active.balance, active.currency);
          }
        }
      } catch {}
      if (!cancelled) useTradingStore.getState().setAuthChecked(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // 2) Connect as the active account (or to the public feed when logged out).
  useEffect(() => {
    if (!authChecked) return;
    socket.setTarget(activeLoginid);
    socket.connect();
    return () => socket.disconnect();
  }, [authChecked, activeLoginid]);

  // 3) Account streams, only once the open socket belongs to the active account.
  useEffect(() => {
    if (status !== "open" || !activeLoginid || connectedAs !== activeLoginid) return;
    const acct = useTradingStore.getState().accounts.find((a) => a.loginid === activeLoginid);
    if (acct) useTradingStore.getState().setBalance(acct.balance ?? 0, acct.currency);
    socket.fire({ balance: 1, subscribe: 1 });
    socket.fire({ proposal_open_contract: 1, subscribe: 1 });
  }, [status, activeLoginid, connectedAs]);

  // 4) Global message router.
  useEffect(() => {
    return socket.subscribe((msg) => {
      const st = useTradingStore.getState();
      switch (msg.msg_type) {
        case "balance":
          if (msg.balance) st.setBalance(Number(msg.balance.balance), msg.balance.currency);
          break;
        case "tick": {
          const sym = msg.tick?.symbol ?? msg.tick?.underlying_symbol;
          if (sym !== st.symbol) break;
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
            symbol: c.underlying ?? c.underlying_symbol,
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

  // 5) Discover tradable symbols from the provider; keep the fallback list on failure.
  useEffect(() => {
    if (status !== "open") return;
    let cancelled = false;
    socket
      .send({ active_symbols: "brief" })
      .then((res) => {
        if (cancelled) return;
        const list = parseSymbols(res.active_symbols ?? []);
        if (!list.length) return;
        const st = useTradingStore.getState();
        st.setSymbols(list);
        if (!list.some((s) => s.symbol === st.symbol)) {
          const preferred = list.find((s) => /volatility 100/i.test(s.name)) ?? list[0];
          st.setSymbol(preferred.symbol);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [status, connectedAs]);

  // 6) History + live ticks for the selected symbol.
  useEffect(() => {
    if (status !== "open") return;
    let cancelled = false;
    let subId: string | null = null;
    useTradingStore.getState().resetMarket();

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
        /* reconnect logic will retry */
      }
    })();

    return () => {
      cancelled = true;
      if (subId) socket.fire({ forget: subId });
    };
  }, [status, symbol, connectedAs]);
}
