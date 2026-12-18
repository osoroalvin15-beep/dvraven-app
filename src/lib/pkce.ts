import { APP_ID, OAUTH_SCOPE, OAUTH_URL, REDIRECT_PATH } from "./apiConfig";

const VERIFIER_KEY = "dvraven.pkce.verifier";
const STATE_KEY = "dvraven.pkce.state";

function b64url(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  arr.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function randomString(byteLen = 48): string {
  return b64url(crypto.getRandomValues(new Uint8Array(byteLen)));
}

export function redirectUri(): string {
  return `${window.location.origin}${REDIRECT_PATH}`;
}

/** Starts Authorization Code + PKCE login (or sign-up) by redirecting to Deriv. */
export async function startLogin(opts: { signup?: boolean } = {}) {
  if (!APP_ID) {
    alert("NEXT_PUBLIC_APP_ID is not set. Add your Deriv app ID and redeploy.");
    return;
  }
  const verifier = randomString(48); // 64 chars, within the 43-128 allowed
  const state = randomString(24);
  const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  sessionStorage.setItem(VERIFIER_KEY, verifier);
  sessionStorage.setItem(STATE_KEY, state);

  const params = new URLSearchParams({
    response_type: "code",
    client_id: APP_ID,
    redirect_uri: redirectUri(),
    scope: OAUTH_SCOPE,
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  });
  if (opts.signup) params.set("prompt", "registration");
  window.location.href = `${OAUTH_URL}?${params.toString()}`;
}

/** Returns the stored verifier if `state` matches, and clears both. */
export function consumePkce(state: string | null): string | null {
  const savedState = sessionStorage.getItem(STATE_KEY);
  const verifier = sessionStorage.getItem(VERIFIER_KEY);
  sessionStorage.removeItem(STATE_KEY);
  sessionStorage.removeItem(VERIFIER_KEY);
  if (!state || !savedState || state !== savedState) return null;
  return verifier;
}
