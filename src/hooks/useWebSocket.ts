"use client";

import { useEffect } from "react";
import { WS_URL } from "@/lib/apiConfig";
import { useTradingStore } from "@/store/useTradingStore";

type Handler = (msg: any) => void;

/**
 * Singleton WebSocket manager: auto-reconnect with backoff, 30s heartbeat ping,
 * request/response matching via req_id, and re-sent subscriptions after reconnect.
 */
class SocketManager {
  private ws: WebSocket | null = null;
  private reqId = 1;
  private pending = new Map<number, { resolve: Handler; reject: (e: any) => void }>();
  private listeners = new Set<Handler>();
  private onOpenHooks = new Set<() => void>();
  private heartbeat: ReturnType<typeof setInterval> | null = null;
  private retry = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private queue: string[] = [];
  private wantOpen = false;

  connect() {
    this.wantOpen = true;
    if (typeof window === "undefined") return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) return;

    useTradingStore.getState().setStatus("connecting");
    const ws = new WebSocket(WS_URL);
    this.ws = ws;

    ws.onopen = () => {
      this.retry = 0;
      useTradingStore.getState().setStatus("open");
      this.heartbeat = setInterval(() => this.rawSend({ ping: 1 }), 30000);
      this.queue.splice(0).forEach((m) => ws.send(m));
      this.onOpenHooks.forEach((h) => h());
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
        // Subscriptions keep streaming on the same req_id; keep the handler for those.
        if (!msg.subscription) this.pending.delete(id);
        if (msg.error) p.reject(msg.error);
        else p.resolve(msg);
      }
      this.listeners.forEach((l) => l(msg));
    };

    ws.onclose = () => {
      if (this.heartbeat) clearInterval(this.heartbeat);
      this.heartbeat = null;
      this.pending.forEach((p) => p.reject({ code: "ConnectionClosed", message: "Connection closed" }));
      this.pending.clear();
      useTradingStore.getState().setStatus("closed");
      if (this.wantOpen) {
        const delay = Math.min(1000 * 2 ** this.retry++, 15000);
        this.retryTimer = setTimeout(() => this.connect(), delay);
      }
    };

    ws.onerror = () => ws.close();
  }

  disconnect() {
    this.wantOpen = false;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.ws?.close();
    this.ws = null;
  }

  private rawSend(payload: object) {
    const data = JSON.stringify(payload);
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(data);
    else this.queue.push(data);
  }

  /** Send a request and await its response. Rejects with the API error object. */
  send<T = any>(payload: Record<string, unknown>): Promise<T> {
    const req_id = this.reqId++;
    return new Promise<T>((resolve, reject) => {
      this.pending.set(req_id, { resolve, reject });
      this.rawSend({ ...payload, req_id });
    });
  }

  /** Fire-and-forget (e.g. forget / forget_all). */
  fire(payload: Record<string, unknown>) {
    this.rawSend(payload);
  }

  subscribe(h: Handler) {
    this.listeners.add(h);
    return () => {
      this.listeners.delete(h);
    };
  }

  onOpen(h: () => void) {
    this.onOpenHooks.add(h);
    if (this.ws?.readyState === WebSocket.OPEN) h();
    return () => {
      this.onOpenHooks.delete(h);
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
