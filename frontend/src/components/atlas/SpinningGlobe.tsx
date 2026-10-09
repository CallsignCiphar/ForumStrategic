"use client";

import { geoDistance, geoOrthographic } from "d3-geo";
import { useEffect, useRef, useState } from "react";
import type { GlobeShapes } from "@/lib/world-map";
import { buildDots, buildMask } from "./Globe";

type Marker = { coord: [number, number]; status: "Active conflict" | "High tension" | "Watch" };
const COLOR = { "Active conflict": "255,92,92", "High tension": "255,159,67", Watch: "92,170,255" } as const;
const TILT = -18; // degrees: show a little more of the northern hemisphere, where most flashpoints are
const SPEED = 4.5; // degrees per second

/**
 * Homepage globe: a canvas dot-field that turns slowly, with pulsing flashpoints on the visible side.
 * Lightweight (no controls); pauses off-screen and when the tab is hidden; static with reduced motion.
 */
export function SpinningGlobe({ shapes, markers, label }: { shapes: GlobeShapes; markers: Marker[]; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const dots = buildDots(buildMask(shapes), 46_000);
    // unit vectors → lon/lat once
    const ll = new Float32Array(dots.count * 2);
    for (let i = 0; i < dots.count; i++) {
      const x = dots.xyz[i * 3], y = dots.xyz[i * 3 + 1], z = dots.xyz[i * 3 + 2];
      ll[i * 2] = (Math.atan2(y, x) * 180) / Math.PI;
      ll[i * 2 + 1] = (Math.asin(z) * 180) / Math.PI;
    }
    const reduce = paused || matchMedia("(prefers-reduced-motion: reduce)").matches;
    let lon = -55; // start with Pakistan in view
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
      for (let i = 0; i < dots.count; i++) {
        const p: [number, number] = [ll[i * 2], ll[i * 2 + 1]];
        if (geoDistance(p, center) > 1.53) continue;
        const xy = proj(p);
        if (!xy) continue;
        const k = dots.kind[i];
        ctx.fillStyle = k === 1 ? "#f1bb3e" : k === 2 ? "#c9b27a" : "rgba(170,200,255,0.62)";
        ctx.fillRect(xy[0] - d / 2, xy[1] - d / 2, d, d);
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
    const tick = (t: number) => {
      const dt = Math.min(64, t - last); last = t;
      if (!reduce) lon += (SPEED * dt) / 1000;
      draw(t);
      if (!reduce && visible && document.visibilityState === "visible") raf = requestAnimationFrame(tick);
    };
    const start = () => { cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(tick); };
    resize(); draw(0);
    const ro = new ResizeObserver(() => { resize(); draw(performance.now()); });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); });
    io.observe(canvas);
    const vis = () => document.visibilityState === "visible" && visible && start();
    document.addEventListener("visibilitychange", vis);
    if (!reduce) start();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener("visibilitychange", vis); };
  }, [shapes, markers, paused]);
  return <div className="globe-preview"><canvas ref={ref} className="spin-globe" role="img" aria-label={label} /><button type="button" className="globe-pause" aria-pressed={paused} onClick={() => setPaused((v) => !v)}>{paused ? "Resume rotation" : "Pause rotation"}</button></div>;
}
