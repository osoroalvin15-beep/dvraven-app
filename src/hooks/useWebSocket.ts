"use client";

import { useEffect } from "react";
import { PUBLIC_WS_URL } from "@/lib/apiConfig";
import { useTradingStore } from "@/store/useTradingStore";

type Handler = (msg: any) => void;

/**
 * Singleton WebSocket manager: auto-reconnect with backoff, 30s heartbeat ping,
 * request/response matching via req_id.
 *
 * Authenticated sockets use a single-use OTP URL (valid ~120s), so a fresh URL is
 * fetched for every (re)connect. With no target account it connects to the public feed.
 */
class SocketManager {
  private ws: WebSocket | null = null;
  private reqId = 1;
  private pending = new Map<number, { resolve: Handler; reject: (e: any) => void }>();
  private listeners = new Set<Handler>();
  private heartbeat: ReturnType<typeof setInterval> | null = null;
  private retry = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private queue: string[] = [];
  private wantOpen = false;
  private target: string | null = null; // account id or null for public
  private generation = 0;

  /** Choose which account (or public) the socket should be connected as; reconnects if it changed. */
  setTarget(accountId: string | null) {
    if (this.target === accountId && this.ws) return;
    this.target = accountId;
    this.generation++;
    this.queue = [];
    if (this.ws) {
      const old = this.ws;
      this.ws = null;
      old.onclose = null;
      old.close();
      this.afterClose();
    }
    if (this.wantOpen) this.connect();
  }

  private async resolveUrl(): Promise<string> {
    if (!this.target) return PUBLIC_WS_URL;
    const r = await fetch("/api/auth/otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountId: this.target }),
    });
    if (r.status === 401) {
      // Session expired: fall back to the public feed and let the UI show logged-out state.
      this.target = null;
      useTradingStore.setState({ accounts: [], activeLoginid: null, balance: null });
      return PUBLIC_WS_URL;
    }
    if (!r.ok) throw new Error("otp_failed");
    return (await r.json()).url as string;
  }

  private afterClose() {
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.heartbeat = null;
    this.pending.forEach((p) => p.reject({ code: "ConnectionClosed", message: "Connection closed" }));
    this.pending.clear();
    useTradingStore.getState().setConnectedAs(null);
    useTradingStore.getState().setStatus("closed");
  }

  connect() {
    this.wantOpen = true;
    if (typeof window === "undefined") return;
    if (this.ws) return;
    const gen = this.generation;
    useTradingStore.getState().setStatus("connecting");

    this.resolveUrl()
      .then((url) => {
        if (gen !== this.generation || !this.wantOpen) return;
        const ws = new WebSocket(url);
        const as = this.target;
        this.ws = ws;

        ws.onopen = () => {
          this.retry = 0;
          useTradingStore.getState().setConnectedAs(as);
          useTradingStore.getState().setStatus("open");
          this.heartbeat = setInterval(() => this.rawSend({ ping: 1 }), 30000);
          this.queue.splice(0).forEach((m) => ws.send(m));
        };

        ws.onmessage = (e) => {
          let msg: any;
          try {
            msg = JSON.parse(e.data);
          } catch {
            return;
          }
          const id = msg.req_id as number | undefined;
          if (id && this.pending.has(id)) {
            const p = this.pending.get(id)!;
            this.pending.delete(id);
            if (msg.error) p.reject(msg.error);
            else p.resolve(msg);
          }
          this.listeners.forEach((l) => l(msg));
        };

        ws.onclose = () => {
          if (this.ws === ws) this.ws = null;
          this.afterClose();
          this.scheduleRetry();
        };
        ws.onerror = () => ws.close();
      })
      .catch(() => {
        if (gen !== this.generation) return;
        this.afterClose();
        this.scheduleRetry();
      });
  }

  private scheduleRetry() {
    if (!this.wantOpen) return;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    const delay = Math.min(1000 * 2 ** this.retry++, 15000);
    this.retryTimer = setTimeout(() => this.connect(), delay);
  }

  disconnect() {
    this.wantOpen = false;
    this.generation++;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    if (this.ws) {
      const old = this.ws;
      this.ws = null;
      old.onclose = null;
      old.close();
    }
    this.afterClose();
  }

  private rawSend(payload: object) {
    const data = JSON.stringify(payload);
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(data);
    else if ((payload as any).ping === undefined) this.queue.push(data);
  }

  /** Send a request and await its response. Rejects with the API error object. */
  send<T = any>(payload: Record<string, unknown>): Promise<T> {
    const req_id = this.reqId++;
    return new Promise<T>((resolve, reject) => {
      this.pending.set(req_id, { resolve, reject });
      this.rawSend({ ...payload, req_id });
    });
  }

  /** Fire-and-forget (e.g. forget / subscriptions handled via the global listener). */
  fire(payload: Record<string, unknown>) {
    this.rawSend(payload);
  }

  subscribe(h: Handler) {
    this.listeners.add(h);
    return () => {
      this.listeners.delete(h);
    };
  }
}

export const socket = new SocketManager();

/** Opens the shared connection for the lifetime of the calling component. */
export function useWebSocket() {
  useEffect(() => {
    socket.connect();
    return () => socket.disconnect();
  }, []);
  return socket;
}
