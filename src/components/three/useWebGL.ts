"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether to render the 3D version of a section: WebGL available, a fine pointer
 * (desktop/laptop), a wide enough screen, and no reduced-motion preference.
 * Server render and first paint use the 2D version, so nothing depends on 3D to be usable.
 */
function check(minWidth: number) {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  if (!window.matchMedia(`(min-width: ${minWidth}px)`).matches) return false;
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

const subscribe = (cb: () => void) => {
  const queries = ["(prefers-reduced-motion: reduce)", "(min-width: 768px)", "(min-width: 1024px)"].map((q) => window.matchMedia(q));
  queries.forEach((q) => q.addEventListener("change", cb));
  return () => queries.forEach((q) => q.removeEventListener("change", cb));
};

export function useCan3D(minWidth = 768) {
  return useSyncExternalStore(subscribe, () => check(minWidth), () => false);
}
