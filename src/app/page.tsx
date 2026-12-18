import Link from "next/link";
import { APP_NAME, oauthLoginUrl } from "@/lib/apiConfig";

const features = [
  ["⚡", "Instant execution", "Live WebSocket pricing and sub-second contract purchase."],
  ["📊", "Live charts", "Candlestick and line charts rendered by TradingView Lightweight Charts."],
  ["🌍", "Multi-asset", "Synthetic indices 24/7, forex, crypto and commodities."],
  ["🧪", "Demo & Real", "Switch between a virtual balance and your live account in one tap."],
];

export default function Home() {
  const loginUrl = oauthLoginUrl();
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <section className="mx-auto flex max-w-3xl flex-col items-center px-5 py-20 text-center">
        <h1 className="text-5xl font-extrabold tracking-tight">
          <span className="text-sky-400">{APP_NAME}</span>
        </h1>
        <p className="mt-4 max-w-xl text-lg text-slate-300">
          Fast, mobile-first options trading. Rise/Fall contracts on synthetic indices, forex and crypto with real-time
          charts.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <a href={loginUrl} className="rounded-xl bg-sky-500 px-6 py-3 font-semibold text-white hover:bg-sky-400">
            Log in / Sign up
          </a>
          <Link
            href="/trade"
            className="rounded-xl border border-white/15 px-6 py-3 font-semibold text-white hover:bg-white/5"
          >
            Explore the terminal
          </Link>
        </div>
        <div className="mt-16 grid w-full gap-4 sm:grid-cols-2">
          {features.map(([icon, title, body]) => (
            <div key={title} className="rounded-2xl border border-white/10 bg-slate-900/60 p-5 text-left">
              <div className="text-2xl">{icon}</div>
              <h3 className="mt-2 font-semibold text-white">{title}</h3>
              <p className="mt-1 text-sm text-slate-400">{body}</p>
            </div>
          ))}
        </div>
        <p className="mt-12 max-w-xl text-xs leading-relaxed text-slate-500">
          {APP_NAME} is a client interface to a third-party regulated provider. It does not hold funds. Trading
          derivatives and options carries a high level of risk; you may lose your entire stake. Make sure use of this
          service is permitted in your jurisdiction.
        </p>
      </section>
    </main>
  );
}
