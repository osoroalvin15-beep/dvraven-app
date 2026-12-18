"use client";

import { useEffect, useState } from "react";
import { consumePkce, redirectUri, startLogin } from "@/lib/pkce";

export default function AuthCallback() {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    window.history.replaceState(null, "", "/auth/callback");

    const err = q.get("error");
    if (err) {
      setError(q.get("error_description") || err);
      return;
    }
    const code = q.get("code");
    const verifier = consumePkce(q.get("state"));
    if (!code || !verifier) {
      setError("Login session expired or was invalid. Please try again.");
      return;
    }
    fetch("/api/auth/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, code_verifier: verifier, redirect_uri: redirectUri() }),
    })
      .then(async (r) => {
        if (!r.ok) {
          const d = await r.json().catch(() => ({}));
          throw new Error(d.error_description || d.error || "Token exchange failed");
        }
        window.location.replace("/trade");
      })
      .catch((e) => setError(e.message));
  }, []);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-950 p-6 text-center text-slate-100">
      {error ? (
        <>
          <p className="max-w-sm text-rose-400">{error}</p>
          <button onClick={() => startLogin()} className="rounded-lg bg-sky-500 px-4 py-2 font-semibold text-white">
            Try again
          </button>
          <a href="/" className="text-sm text-slate-400 underline">
            Back home
          </a>
        </>
      ) : (
        <p className="text-slate-300">Signing you in…</p>
      )}
    </main>
  );
}
