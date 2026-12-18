export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || "DvRaven";

/** OAuth2 client_id of your app registered on developers.deriv.com */
export const APP_ID = process.env.NEXT_PUBLIC_APP_ID || "";

export const OAUTH_URL = process.env.NEXT_PUBLIC_OAUTH_URL || "https://auth.deriv.com/oauth2/auth";
export const TOKEN_URL = process.env.TOKEN_URL || "https://auth.deriv.com/oauth2/token";
export const API_BASE = process.env.NEXT_PUBLIC_API_URL || "https://api.derivws.com";
export const PUBLIC_WS_URL =
  process.env.NEXT_PUBLIC_PUBLIC_WS_URL || "wss://api.derivws.com/trading/v1/options/ws/public";
export const OAUTH_SCOPE = process.env.NEXT_PUBLIC_OAUTH_SCOPE || "trade";

export const REDIRECT_PATH = "/api/auth/callback";

export interface SymbolDef {
  symbol: string;
  name: string;
  group: string;
}

/** Fallback list, replaced at runtime by the provider's active_symbols when available. */
export const FALLBACK_SYMBOLS: SymbolDef[] = [
  { symbol: "R_10", name: "Volatility 10 Index", group: "Synthetic" },
  { symbol: "R_25", name: "Volatility 25 Index", group: "Synthetic" },
  { symbol: "R_50", name: "Volatility 50 Index", group: "Synthetic" },
  { symbol: "R_75", name: "Volatility 75 Index", group: "Synthetic" },
  { symbol: "R_100", name: "Volatility 100 Index", group: "Synthetic" },
  { symbol: "frxEURUSD", name: "EUR/USD", group: "Forex" },
  { symbol: "frxGBPUSD", name: "GBP/USD", group: "Forex" },
  { symbol: "frxUSDJPY", name: "USD/JPY", group: "Forex" },
  { symbol: "cryBTCUSD", name: "BTC/USD", group: "Crypto" },
  { symbol: "cryETHUSD", name: "ETH/USD", group: "Crypto" },
  { symbol: "frxXAUUSD", name: "Gold/USD", group: "Commodities" },
];

export interface DurationUnit {
  value: "t" | "s" | "m" | "h";
  label: string;
}
export const DURATION_UNITS: DurationUnit[] = [
  { value: "t", label: "Ticks" },
  { value: "s", label: "Seconds" },
  { value: "m", label: "Minutes" },
  { value: "h", label: "Hours" },
];

export type ContractSide = "CALL" | "PUT";
