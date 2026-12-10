"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Server-time helpers. Phones' clocks can be minutes off, so every timer on a live screen is
 * computed from server timestamps plus the measured offset between this device and the server.
 */
export function useServerOffset() {
  const offset = useRef(0);
  const update = (serverNowIso: string, sentAt: number, receivedAt: number) => {
    const latency = (receivedAt - sentAt) / 2;
    offset.current = new Date(serverNowIso).getTime() + latency - receivedAt;
  };
  return { offset, update };
}

/** Milliseconds until `target` (server time), updated ~10×/s while counting. */
export function useRemaining(targetIso: string | null, offset: React.RefObject<number>) {
  const [ms, setMs] = useState<number | null>(null);
  useEffect(() => {
    if (!targetIso) return;
    const target = new Date(targetIso).getTime();
    const tick = () => setMs(Math.max(0, target - (Date.now() + (offset.current ?? 0))));
    const first = requestAnimationFrame(tick);
    const id = setInterval(tick, 100);
    return () => {
      cancelAnimationFrame(first);
      clearInterval(id);
    };
  }, [targetIso, offset]);
  return targetIso ? ms : null;
}

/**
 * Poll a JSON endpoint about once a second while the tab is visible, and again right when the
 * server says the phase will change. Returns the latest data and when it was received.
 */
export function usePoll<T extends { nextChangeAt?: string | null; state?: { nextChangeAt: string | null } }>(
  url: string | null,
  opts: { intervalMs?: number; offset: React.RefObject<number>; onData?: (data: T, sentAt: number, receivedAt: number) => void },
) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<number | null>(null);
  const onData = useRef(opts.onData);
  useEffect(() => {
    onData.current = opts.onData;
  });

  useEffect(() => {
    if (!url) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let inFlight = false;

    const run = async () => {
      if (stopped || inFlight || document.visibilityState === "hidden") return schedule();
      inFlight = true;
      const sentAt = Date.now();
      try {
        const res = await fetch(url, { cache: "no-store" });
        const receivedAt = Date.now();
        if (!res.ok) setError(res.status);
        else {
          const json = (await res.json()) as T;
          setError(null);
          setData(json);
          onData.current?.(json, sentAt, receivedAt);
          inFlight = false;
          return schedule(json);
        }
      } catch {
        setError(0);
      }
      inFlight = false;
      schedule();
    };

    const schedule = (latest?: T) => {
      if (stopped) return;
      clearTimeout(timer);
      let wait = opts.intervalMs ?? 1000;
      const next = latest?.nextChangeAt ?? latest?.state?.nextChangeAt;
      if (next) {
        const until = new Date(next).getTime() - (Date.now() + (opts.offset.current ?? 0)) + 60;
        if (until > 0 && until < wait) wait = until; // land right on the phase change
      }
      timer = setTimeout(run, wait);
    };

    const onVisible = () => document.visibilityState === "visible" && run();
    document.addEventListener("visibilitychange", onVisible);
    run();
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [url, opts.intervalMs, opts.offset]);

  return { data, error };
}
