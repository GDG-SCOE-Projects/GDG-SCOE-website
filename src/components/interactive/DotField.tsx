"use client";

import { useEffect, useRef } from "react";

/**
 * A field of quiet grey dots. Where the cursor (or a finger) passes, nearby dots swell and
 * light up in the four Google colours — the colour depends on the direction from the pointer —
 * then ease back. Plain 2D canvas, drawn only while visible and while something is changing.
 */
const COLORS = ["#4285f4", "#ea4335", "#fbbc04", "#34a853"];
const GAP = 28; // px between dots
const RADIUS = 150; // px of influence around the pointer

export function DotField({ className = "" }: { className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let w = 0;
    let h = 0;
    let dots: { x: number; y: number; e: number }[] = []; // e: energy 0..1
    const pointer = { x: -9999, y: -9999, active: false };
    let frame = 0;
    let visible = false;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = el.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      el.width = Math.round(w * dpr);
      el.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dots = [];
      const ox = (w % GAP) / 2;
      const oy = (h % GAP) / 2;
      for (let y = oy; y <= h; y += GAP) for (let x = ox; x <= w; x += GAP) dots.push({ x, y, e: 0 });
      draw();
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      let busy = false;
      for (const d of dots) {
        const dx = d.x - pointer.x;
        const dy = d.y - pointer.y;
        const dist = Math.hypot(dx, dy);
        const target = pointer.active && dist < RADIUS ? Math.pow(1 - dist / RADIUS, 1.6) : 0;
        d.e += (target - d.e) * (target > d.e ? 0.35 : 0.06); // light up fast, fade slowly
        if (d.e > 0.004) busy = true;
        if (d.e < 0.02) {
          ctx.fillStyle = "rgba(255,255,255,0.10)";
          ctx.fillRect(d.x - 0.75, d.y - 0.75, 1.5, 1.5);
          continue;
        }
        const angle = Math.atan2(dy, dx);
        const color = COLORS[Math.floor(((angle + Math.PI) / (Math.PI * 2)) * 4) % 4]!;
        ctx.globalAlpha = 0.25 + d.e * 0.75;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(d.x, d.y, 0.8 + d.e * 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      return busy;
    };

    const loop = () => {
      const busy = draw();
      frame = busy || pointer.active ? requestAnimationFrame(loop) : 0;
    };
    const wake = () => {
      if (!frame && visible && !reduced) frame = requestAnimationFrame(loop);
    };

    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
      pointer.active = pointer.x >= 0 && pointer.y >= 0 && pointer.x <= w && pointer.y <= h;
      wake();
    };
    const leave = () => {
      pointer.active = false;
      wake();
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      if (!visible) leave();
    });
    io.observe(el);
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    // Listen on the window so the field reacts even with content layered above it.
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", move, { passive: true });
    window.addEventListener("pointerup", (e) => e.pointerType !== "mouse" && leave(), { passive: true });
    document.addEventListener("pointerleave", leave);

    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", move);
      document.removeEventListener("pointerleave", leave);
    };
  }, []);

  return <canvas ref={canvas} aria-hidden className={`pointer-events-none absolute inset-0 size-full ${className}`} />;
}
