# 🪶 DvRaven

Mobile-first web/PWA client for short-term options trading (Rise/Fall) over a real-time WebSocket API. Built with Next.js 14 (App Router), TypeScript, Tailwind, Zustand and TradingView Lightweight Charts. It holds no user funds; login, deposits and withdrawals are handled by the provider.

## Quick start

```bash
npm install
cp .env.example .env.local   # set NEXT_PUBLIC_APP_ID
npm run dev                  # http://localhost:3000
```

Without your own App ID the app falls back to the provider's public test app ID (`1089`), enough to see live charts. To trade you need your own registered App ID.

### Provider setup (Deriv)

1. Register an app at https://api.deriv.com and note the **App ID**.
2. Set the OAuth redirect URL to `https://YOUR_DOMAIN/api/auth/callback` (for local dev: `http://localhost:3000/api/auth/callback`).
3. Set your commission markup on the app registration page; it is applied server-side by the provider to contracts bought through your App ID.

## How it works

| Piece | File |
| --- | --- |
| Endpoints, App ID, symbols | `src/lib/apiConfig.ts` |
| Singleton WebSocket (reconnect with backoff, 30s ping, `req_id` matching) | `src/hooks/useWebSocket.ts` |
| Authorize, balance, history + tick stream, contract updates | `src/hooks/useTradingSession.ts` |
| Live payout quote stream (`proposal`) | `src/hooks/usePriceProposal.ts` |
| Global state | `src/store/useTradingStore.ts` |
| OAuth redirect handler | `src/app/api/auth/callback/route.ts` |

Flow: connect → `authorize` → `balance` + `proposal_open_contract` subscriptions → `ticks_history` (60s candles) + `ticks` → `proposal` per side → `buy` with the proposal `id` and `ask_price`.

**Token handling:** the callback forwards `acctN/tokenN/curN` to `/trade` in the URL fragment, the client stores them in `localStorage` and immediately clears the address bar. Treat these as sensitive: do not add third-party scripts, and consider an httpOnly-cookie session if you extend this.

## Android (Capacitor)

```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init DvRaven com.yourdomain.dvraven
npm run build
npx cap add android && npx cap sync && npx cap open android
```

Note: this app uses server routes, so for a Capacitor bundle either point the WebView at your deployed URL (`server.url` in `capacitor.config`) or move the callback to a static flow.

## Compliance

This is a UI client for a third-party regulated provider. Check licensing, marketing and distribution rules in your target markets (e.g. Capital Markets Authority guidance in Kenya) before launching. Trading derivatives carries a high risk of loss.

## License

MIT
