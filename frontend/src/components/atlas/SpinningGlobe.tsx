"use client";

import { geoDistance, geoOrthographic } from "d3-geo";
import { useEffect, useRef, useState } from "react";
import type { GlobeShapes } from "@/lib/world-map";
import { buildDots, buildMask } from "./Globe";
import { globeBasis } from "./globe-basis";

type Marker = { coord: [number, number]; status: "Active conflict" | "High tension" | "Watch" };
const COLOR = { "Active conflict": "255,92,92", "High tension": "255,159,67", Watch: "92,170,255" } as const;
const TILT = -18; // degrees: show a little more of the northern hemisphere, where most flashpoints are
const SPEED = 4.5; // degrees per second

/**
 * Homepage globe: a canvas dot-field that turns slowly, with pulsing flashpoints on the visible side.
 * Preserves orientation when paused, off-screen or hidden; static with reduced motion.
 */
export function SpinningGlobe({ shapes, markers, label }: { shapes: GlobeShapes; markers: Marker[]; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const longitude = useRef(-55); // Start with Pakistan in view, once per mounted globe.
  const frameTime = useRef(0);
  const syncAnimation = useRef<(() => void) | null>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const dots = buildDots(buildMask(shapes), 46_000);
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0, last = performance.now(), visible = true, size = 0, dpr = 1;
    const proj = geoOrthographic().clipAngle(90);

    const resize = () => {
      dpr = Math.min(2, devicePixelRatio || 1);
      size = canvas.clientWidth;
      canvas.width = canvas.height = Math.round(size * dpr);
      proj.scale((size / 2) * 0.86 * dpr).translate([(size / 2) * dpr, (size / 2) * dpr]);
    };
    const draw = (t: number) => {
      const W = canvas.width, r = proj.scale(), [cx, cy] = proj.translate();
      const lon = longitude.current;
      proj.rotate([lon, TILT]);
      ctx.clearRect(0, 0, W, W);
      const halo = ctx.createRadialGradient(cx, cy, r * 0.9, cx, cy, r * 1.16);
      halo.addColorStop(0, "rgba(64,140,255,0.28)"); halo.addColorStop(1, "rgba(64,140,255,0)");
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, r * 1.16, 0, Math.PI * 2); ctx.fill();
      const sea = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
      sea.addColorStop(0, "#1d3570"); sea.addColorStop(1, "#0b1530");
      ctx.fillStyle = sea; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      const center: [number, number] = [-lon, -TILT];
      const d = 1.35 * dpr;
      const { east, north, forward } = globeBasis(-lon, -TILT);
      const { xyz, kind, count } = dots;
      const horizon = Math.cos(1.53);
      // Project the existing unit vectors directly: no per-dot trig or temporary arrays.
      for (let i = 0; i < count; i++) {
        const x = xyz[i * 3], y = xyz[i * 3 + 1], z = xyz[i * 3 + 2];
        if (x * forward[0] + y * forward[1] + z * forward[2] < horizon) continue;
        const px = cx + r * (x * east[0] + y * east[1]);
        const py = cy - r * (x * north[0] + y * north[1] + z * north[2]);
        const k = kind[i];
        ctx.fillStyle = k === 1 ? "#f1bb3e" : k === 2 ? "#c9b27a" : "rgba(170,200,255,0.62)";
        ctx.fillRect(px - d / 2, py - d / 2, d, d);
      }
      for (const m of markers) {
        if (geoDistance(m.coord, center) > 1.45) continue;
        const xy = proj(m.coord);
        if (!xy) continue;
        const c = COLOR[m.status], pulse = (Math.sin(t / 520 + m.coord[0]) + 1) / 2;
        ctx.fillStyle = `rgba(${c},${0.18 + 0.12 * pulse})`;
        ctx.beginPath(); ctx.arc(xy[0], xy[1], (7 + 6 * pulse) * dpr, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgb(${c})`;
        ctx.beginPath(); ctx.arc(xy[0], xy[1], 3.2 * dpr, 0, Math.PI * 2); ctx.fill();
      }
      const rim = ctx.createRadialGradient(cx, cy, r * 0.75, cx, cy, r);
      rim.addColorStop(0, "rgba(5,10,25,0)"); rim.addColorStop(1, "rgba(5,10,25,0.55)");
      ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    };
    const canAnimate = () => !pausedRef.current && !motion.matches && visible && document.visibilityState === "visible";
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    const tick = (t: number) => {
      raf = 0;
      if (!canAnimate()) return;
      const dt = Math.min(64, t - last); last = t;
      longitude.current += (SPEED * dt) / 1000;
      frameTime.current = t;
      draw(t);
      raf = requestAnimationFrame(tick);
    };
    const sync = () => {
      if (!canAnimate()) { stop(); return; }
      if (raf) return;
      // Resume from the last rendered angle, without counting time spent paused.
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };
    syncAnimation.current = sync;
    resize(); draw(frameTime.current);
    const ro = new ResizeObserver(() => { resize(); draw(frameTime.current); });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); });
    io.observe(canvas);
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", sync);
    sync();
    return () => {
      stop(); ro.disconnect(); io.disconnect();
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", sync);
      syncAnimation.current = null;
    };
  }, [shapes, markers]);
  const togglePause = () => {
    pausedRef.current = !pausedRef.current;
    // Cancel the pending frame immediately; pausing never redraws or resets the canvas.
    syncAnimation.current?.();
    setPaused(pausedRef.current);
  };
  return <div className="globe-preview"><canvas ref={ref} className="spin-globe" role="img" aria-label={label} /><button type="button" className="globe-pause" aria-pressed={paused} onClick={togglePause}>{paused ? "Resume rotation" : "Pause rotation"}</button></div>;
}
