import { create } from "zustand";

export interface Tick {
  time: number; // epoch seconds
  price: number;
}

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface Account {
  loginid: string;
  token: string;
  currency: string;
  isVirtual: boolean;
}

export interface OpenContract {
  contract_id: number;
  symbol: string;
  contract_type: string;
  buy_price: number;
  payout: number;
  profit?: number;
  is_sold: boolean;
  status?: "open" | "won" | "lost";
  longcode?: string;
  entry_spot?: number;
  current_spot?: number;
  purchase_time: number;
}

export type ConnectionStatus = "connecting" | "open" | "closed";

interface TradingState {
  status: ConnectionStatus;
  setStatus: (s: ConnectionStatus) => void;

  accounts: Account[];
  activeLoginid: string | null;
  setAccounts: (a: Account[]) => void;
  setActive: (loginid: string) => void;

  balance: number | null;
  currency: string;
  setBalance: (b: number, c: string) => void;

  symbol: string;
  setSymbol: (s: string) => void;

  ticks: Tick[];
  candles: Candle[];
  lastTick: Tick | null;
  setHistory: (ticks: Tick[], candles: Candle[]) => void;
  pushTick: (t: Tick) => void;
  upsertCandle: (c: Candle) => void;
  resetMarket: () => void;

  contracts: OpenContract[];
  upsertContract: (c: Partial<OpenContract> & { contract_id: number }) => void;
}

export const useTradingStore = create<TradingState>((set) => ({
  status: "closed",
  setStatus: (status) => set({ status }),

  accounts: [],
  activeLoginid: null,
  setAccounts: (accounts) => set({ accounts }),
  setActive: (activeLoginid) => set({ activeLoginid, balance: null }),

  balance: null,
  currency: "USD",
  setBalance: (balance, currency) => set({ balance, currency }),

  symbol: "R_100",
  setSymbol: (symbol) => set({ symbol }),

  ticks: [],
  candles: [],
  lastTick: null,
  setHistory: (ticks, candles) =>
    set({ ticks, candles, lastTick: ticks[ticks.length - 1] ?? null }),
  pushTick: (t) =>
    set((s) => {
      const ticks = s.ticks.length > 1000 ? s.ticks.slice(-800) : s.ticks.slice();
      ticks.push(t);
      return { ticks, lastTick: t };
    }),
  upsertCandle: (c) =>
    set((s) => {
      const candles = s.candles.slice();
      const last = candles[candles.length - 1];
      if (last && last.time === c.time) candles[candles.length - 1] = c;
      else candles.push(c);
      return { candles };
    }),
  resetMarket: () => set({ ticks: [], candles: [], lastTick: null }),

  contracts: [],
  upsertContract: (c) =>
    set((s) => {
      const i = s.contracts.findIndex((x) => x.contract_id === c.contract_id);
      if (i === -1) {
        return {
          contracts: [
            {
              symbol: "",
              contract_type: "",
              buy_price: 0,
              payout: 0,
              is_sold: false,
              purchase_time: Date.now() / 1000,
              ...c,
            } as OpenContract,
            ...s.contracts,
          ].slice(0, 50),
        };
      }
      const contracts = s.contracts.slice();
      contracts[i] = { ...contracts[i], ...c };
      return { contracts };
    }),
}));
