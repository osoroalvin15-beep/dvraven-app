export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || "DvRaven";
export const APP_ID = process.env.NEXT_PUBLIC_APP_ID || "1089"; // 1089 = Deriv public demo app id
export const WS_BASE =
  process.env.NEXT_PUBLIC_WS_URL || "wss://ws.derivws.com/websockets/v3";
export const OAUTH_URL =
  process.env.NEXT_PUBLIC_OAUTH_URL || "https://oauth.deriv.com/oauth2/authorize";

export const WS_URL = `${WS_BASE}?app_id=${APP_ID}`;

export function oauthLoginUrl(): string {
  return `${OAUTH_URL}?app_id=${APP_ID}&l=EN&brand=deriv`;
}

export interface SymbolDef {
  symbol: string;
  name: string;
  group: "Synthetic" | "Forex" | "Crypto" | "Commodities";
}

export const SYMBOLS: SymbolDef[] = [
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

/** Commission markup (percent) applied to contracts bought through this APP_ID. */
export const APP_MARKUP_PERCENTAGE = Number(
  process.env.NEXT_PUBLIC_APP_MARKUP_PERCENTAGE || 0
);
