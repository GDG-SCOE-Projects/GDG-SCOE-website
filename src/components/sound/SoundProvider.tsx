"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { DomainColor } from "@/content/domains";
import { SoundEngine } from "./engine";

type Kind = "tick" | "select" | "back";
type SoundApi = {
  enabled: boolean;
  toggle: () => void;
  play: (kind: Kind, color?: DomainColor | "white") => void;
};

const SoundContext = createContext<SoundApi>({ enabled: false, toggle: () => {}, play: () => {} });
const STORAGE_KEY = "gdg-sound";

/** Sound is off until the visitor turns it on; the choice is remembered on this device. */
export function SoundProvider({ children }: { children: ReactNode }) {
  const engine = useRef<SoundEngine | null>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    try {
      // Restoring a stored preference after mount is intentional: storage isn't available during SSR.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (localStorage.getItem(STORAGE_KEY) === "on") setEnabled(true);
    } catch {
      /* storage blocked — stay off */
    }
  }, []);

  const getEngine = () => (engine.current ??= new SoundEngine());

  const toggle = useCallback(() => {
    setEnabled((on) => {
      const next = !on;
      try {
        localStorage.setItem(STORAGE_KEY, next ? "on" : "off");
      } catch {
        /* ignore */
      }
      if (next) getEngine().chord();
      else getEngine().back();
      return next;
    });
  }, []);

  const play = useCallback(
    (kind: Kind, color: DomainColor | "white" = "white") => {
      if (!enabled) return;
      const e = getEngine();
      if (kind === "tick") e.tick(color);
      else if (kind === "select") e.select(color);
      else e.back();
    },
    [enabled],
  );

  const value = useMemo(() => ({ enabled, toggle, play }), [enabled, toggle, play]);
  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

export const useSound = () => useContext(SoundContext);
