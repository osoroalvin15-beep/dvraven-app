# 🪶 DvRaven

Mobile-first web/PWA client for short-term options trading (Rise/Fall) over a real-time WebSocket API. Built with Next.js 14 (App Router), TypeScript, Tailwind, Zustand and TradingView Lightweight Charts. It holds no user funds; login, deposits and withdrawals are handled by the provider.

## Quick start

```bash
npm install
cp .env.example .env.local   # set NEXT_PUBLIC_APP_ID
npm run dev                  # http://localhost:3000
```

Without an App ID you can still view live charts from the public feed; logging in and trading need your registered App ID.

### Provider setup (Deriv, new developer platform)

1. Register an OAuth2 app at https://developers.deriv.com and note the **App ID** (`client_id`).
2. Set the redirect URL to `https://YOUR_DOMAIN/api/auth/callback` (local dev: `http://localhost:3000/api/auth/callback`). It must match exactly.
3. Enable the `trade` scope on the app.
4. Set your commission markup on the app registration page; it is applied by the provider to contracts bought through your App ID.

## How it works

| Piece | File |
| --- | --- |
| Endpoints, App ID, symbols | `src/lib/apiConfig.ts` |
| Singleton WebSocket (reconnect with backoff, 30s ping, `req_id` matching) | `src/hooks/useWebSocket.ts` |
| Authorize, balance, history + tick stream, contract updates | `src/hooks/useTradingSession.ts` |
| Live payout quote stream (`proposal`) | `src/hooks/usePriceProposal.ts` |
| Global state | `src/store/useTradingStore.ts` |
| OAuth redirect handler | `src/app/api/auth/callback/route.ts` |

Flow: Authorization Code + PKCE login at `auth.deriv.com` → `/api/auth/callback` → `/auth/callback` page → `POST /api/auth/token` (server exchanges the code, stores the access token in an **httpOnly cookie**) → `GET /api/auth/accounts` → `POST /api/auth/otp` returns a single-use WebSocket URL for the chosen account → `balance`, `proposal_open_contract`, `ticks_history` + `ticks`, `proposal` per side, `buy`. Logged-out visitors get read-only charts from the public feed.

**Token handling:** the access token never reaches browser JavaScript. OTP URLs are valid ~120 seconds and single use, so a fresh one is fetched on every reconnect.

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
