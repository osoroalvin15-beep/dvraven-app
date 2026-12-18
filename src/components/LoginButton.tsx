"use client";

import { startLogin } from "@/lib/pkce";

export default function LoginButton() {
  return (
    <div className="flex flex-wrap justify-center gap-3">
      <button
        onClick={() => startLogin()}
        className="rounded-xl bg-sky-500 px-6 py-3 font-semibold text-white hover:bg-sky-400"
      >
        Log in with Deriv
      </button>
      <button
        onClick={() => startLogin({ signup: true })}
        className="rounded-xl border border-sky-500/50 px-6 py-3 font-semibold text-sky-300 hover:bg-sky-500/10"
      >
        Sign up
      </button>
    </div>
  );
}
