"use client";

import {globeFrame} from "./globe-layout";
import {globeBasis} from "./globe-basis";
import { geoDistance, geoGraticule10, geoInterpolate, geoOrthographic, geoPath } from "d3-geo";
import {Minus,Pause,Play,Plus,RotateCcw} from "lucide-react";
import { forwardRef, useCallback, useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from "react";
import {globeStatusLabels,type GlobePlace} from "@/lib/coverage";
import type {GlobeStatusEntry} from "@psf/contracts";
import type { GlobeShapes,GlobeBoundaries } from "@/lib/world-map";

type LonLat = [number, number];
type Cam = { lon: number; lat: number; zoom: number };
export type GlobeHandle = { flyTo: (center: LonLat, zoom: number) => void };

const MASK_W = 2048, MASK_H = 1024;
const MIN_Z = 0.85, MAX_Z = 9;
const RAD = Math.PI / 180;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/* ---------- dot field: points on the sphere, sampled from a land mask ---------- */

type DotSet = { n: number; xyz: Float32Array; kind: Uint8Array; count: number };

export function buildMask(s: GlobeShapes) {
  const c = document.createElement("canvas");
  c.width = MASK_W; c.height = MASK_H;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.globalCompositeOperation = "lighter";
  x.fillStyle = "#f00"; x.fill(new Path2D(s.land));
  x.fillStyle = "#0f0"; x.fill(new Path2D(s.pakistan));
  x.save(); x.beginPath(); x.rect(...s.disputed); x.clip(); x.fillStyle = "#00f"; x.fill(new Path2D(s.india)); x.restore();
  return x.getImageData(0, 0, MASK_W, MASK_H).data;
}

/** Fibonacci-sphere points that fall on land, as unit vectors. kind: 0 land, 1 Pakistan, 2 disputed. */
export function buildDots(mask: Uint8ClampedArray, n: number): DotSet {
  const xyz = new Float32Array(n * 0.4 * 3);
  const kind = new Uint8Array(n * 0.4);
  const golden = Math.PI * (3 - Math.sqrt(5));
  let k = 0;
  for (let i = 0; i < n && k < kind.length; i++) {
    const y = 1 - ((i + 0.5) * 2) / n;
    const lat = Math.asin(y);
    let lon = (i * golden) % (2 * Math.PI);
    if (lon > Math.PI) lon -= 2 * Math.PI;
    const px = Math.min(MASK_W - 1, ((lon + Math.PI) / (2 * Math.PI)) * MASK_W) | 0;
    const py = Math.min(MASK_H - 1, ((Math.PI / 2 - lat) / Math.PI) * MASK_H) | 0;
    const j = (py * MASK_W + px) * 4;
    const t = mask[j + 1] > 100 ? 1 : mask[j + 2] > 100 ? 2 : mask[j] > 100 ? 0 : 255;
    if (t === 255) continue;
    const cl = Math.cos(lat);
    xyz[k * 3] = cl * Math.cos(lon); xyz[k * 3 + 1] = cl * Math.sin(lon); xyz[k * 3 + 2] = y;
    kind[k++] = t;
  }
  return { n, xyz, kind, count: k };
}

/* ---------- component ---------- */

type Props = {
  shapes: GlobeShapes;
  places: GlobePlace[];
  boundaries?:GlobeBoundaries;
  showBorders?:boolean;
  statusEntries?:GlobeStatusEntry[];
  selectedStatus?:string;
  onStatus?:(id:string)=>void;
  rotationSpeed?:number;
  showCover: boolean;
  selPlace?: GlobePlace;
  onPlace: (p: GlobePlace) => void;
  onHover?: (p: GlobePlace | null) => void;
  initial: Cam;
};

export const Globe = forwardRef<GlobeHandle, Props>(function Globe(props, ref) {
  const {shapes,places,showCover,selPlace,onPlace,onHover,initial,boundaries,showBorders=true,statusEntries=[],selectedStatus,onStatus,rotationSpeed=5}=props;
  const instanceId=useId().replace(/:/g,"");
  const hatchId="globe-watch-"+instanceId,goldId="globe-gold-"+instanceId;
  const statusGroups=useMemo(()=>{const groups=new Map<string,GlobeStatusEntry[]>();for(const entry of statusEntries){const group=groups.get(entry.country.id)||[];group.push(entry);groups.set(entry.country.id,group);}const severity={active_conflict:0,high_tension:1,watch:2};return [...groups.values()].map(entries=>entries.toSorted((a,b)=>severity[a.status]-severity[b.status]||a.id.localeCompare(b.id)));},[statusEntries]);
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 900, h: 600 });
  const [cam, setCam] = useState<Cam>(initial);
  const [spin, setSpin] = useState(true);
  const spinRef=useRef(true),hovered=useRef(false),focused=useRef(false);
  const [hover, setHover] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false); // overlay is client-only (floating-point geometry)
  const camRef = useRef(cam);
  const sets = useRef<(DotSet | null)[]>([null, null, null]);
  const maskRef = useRef<Uint8ClampedArray | null>(null);
  const anim = useRef<{ fly?: (t: number) => Cam | null; vel?: { lon: number; lat: number }; last: number; idleSince: number }>({ last: 0, idleSince: 0 });
  type Drag = { id: number; x: number; y: number; moved: boolean; pts: Map<number, { x: number; y: number }>; pinch?: number; t?: number };
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const syncAnimation = useRef<(() => void) | null>(null);
  const reduced = useRef(false);
  const [reducedMotion,setReducedMotion]=useState(false);

  const frame=globeFrame(size),R0=frame.radius;
  const R = R0 * cam.zoom;
  const update = useCallback((c: Cam) => { camRef.current = c; setCam(c); }, []);

  const projection = useMemo(
    () => geoOrthographic().rotate([-cam.lon, -cam.lat]).scale(R).translate(frame.center).clipAngle(90).precision(0.6),
    [cam.lon, cam.lat, R, size.w, size.h],
  );

  /* size */
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    setMounted(true);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMotion = () => {
      reduced.current = motion.matches;
      setReducedMotion(motion.matches);
      if (motion.matches) {
        anim.current.fly = undefined; anim.current.vel = undefined;
        spinRef.current=false;setSpin(false);
      }
    };
    onMotion();
    motion.addEventListener("change", onMotion);
    const ro = new ResizeObserver(([e]) => {
      const w=Math.round(e.contentRect.width),h=Math.round(e.contentRect.height);
      // The accessible list hides, rather than remounts, the globe. Ignore its zero-size frame.
      if(w>0&&h>0)setSize(previous=>previous.w===w&&previous.h===h?previous:{w,h});
    });
    ro.observe(el);
    return () => { ro.disconnect(); motion.removeEventListener("change", onMotion); };
  }, []);

  /* dots — build the coarse set now, finer sets lazily on zoom */
  const dotSet = (i: number) => {
    if (!maskRef.current) maskRef.current = buildMask(shapes);
    return (sets.current[i] ??= buildDots(maskRef.current, [36000, 150000, 600000][i]));
  };

  /* draw */
  const draw = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    const { w, h } = size;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (c.width !== w * dpr || c.height !== h * dpr) { c.width = w * dpr; c.height = h * dpr; }
    const ctx = c.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const { lon, lat, zoom } = camRef.current;
    const r = R0 * zoom, [cx,cy] = frame.center;

    // atmosphere + ocean
    const atm = ctx.createRadialGradient(cx, cy, r * 0.96, cx, cy, r * 1.16);
    atm.addColorStop(0, "rgba(0,150,237,0.28)"); atm.addColorStop(1, "rgba(0,150,237,0)");
    if (size.w >= 768) { ctx.fillStyle = atm; ctx.beginPath(); ctx.arc(cx, cy, r * 1.16, 0, Math.PI * 2); ctx.fill(); }
    const sea = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
    sea.addColorStop(0, "#182c5c"); sea.addColorStop(0.75, "#0e1b3d"); sea.addColorStop(1, "#0a1430");
    ctx.fillStyle = sea; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();

    // graticule
    const proj = geoOrthographic().rotate([-lon, -lat]).scale(r).translate([cx, cy]).clipAngle(90).precision(1);
    ctx.beginPath(); geoPath(proj, ctx)(geoGraticule10());
    ctx.strokeStyle = "rgba(143,208,255,0.06)"; ctx.lineWidth = 1; ctx.stroke();

    // dots
    const spacing = (n: number) => r * Math.sqrt((4 * Math.PI) / n);
    const li = spacing(36000) < 7.5 ? 0 : size.w<768 || spacing(150000) < 7.5 ? 1 : 2;
    const set = dotSet(li);
    const sp = spacing(set.n);
    const dotR = clamp(sp * 0.27, 0.8, 2.6);
    const {forward:[fx,fy,fz],east:[ex,ey],north:[nx,ny,nz]} = globeBasis(lon,lat);
    const buckets: number[][] = Array.from({ length: 9 }, () => []); // kind × 3 depth bands
    const { xyz, kind, count } = set;
    for (let i = 0; i < count; i++) {
      const x = xyz[i * 3], y = xyz[i * 3 + 1], z = xyz[i * 3 + 2];
      const d = x * fx + y * fy + z * fz;
      if (d <= 0.02) continue;
      const sx = cx + r * (x * ex + y * ey);
      const sy = cy - r * (x * nx + y * ny + z * nz);
      if (sx < -4 || sy < -4 || sx > w + 4 || sy > h + 4) continue;
      const band = d < 0.3 ? 0 : d < 0.65 ? 1 : 2;
      buckets[kind[i] * 3 + band].push(sx, sy);
    }
    const colors = [["#24365f", "#2e447a", "#3a5490"], ["#9c7a2b", "#d3a234", "#f1bb3e"], ["#6d5a2a", "#8f7432", "#b98f2d"]];
    const radius = [dotR, dotR * 1.15, dotR * 1.05];
    for (let k = 0; k < 3; k++) for (let b = 0; b < 3; b++) {
      const pts = buckets[k * 3 + b];
      if (!pts.length) continue;
      ctx.fillStyle = colors[k][b];
      ctx.beginPath();
      const rr = radius[k];
      for (let j = 0; j < pts.length; j += 2) { ctx.moveTo(pts[j] + rr, pts[j + 1]); ctx.arc(pts[j], pts[j + 1], rr, 0, Math.PI * 2); }
      ctx.fill();
    }

    // rim light
    const rim = ctx.createRadialGradient(cx, cy, r * 0.82, cx, cy, r);
    rim.addColorStop(0, "rgba(7,12,24,0)"); rim.addColorStop(1, "rgba(7,12,24,0.45)");
    ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  }, [size, R0]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { draw(); }, [draw, cam]);

  /* animation loop: fly-to, inertia, idle spin */
  useEffect(() => {
    let raf = 0, visible = true;
    const canAnimate = () => visible && document.visibilityState === "visible" && !drag.current &&
      Boolean(anim.current.fly || anim.current.vel || (rotationSpeed>0 && spinRef.current && !hovered.current && !focused.current && !reduced.current && !selectedStatus && !selPlace && camRef.current.zoom < 1.8));
    const tick = (now: number) => {
      raf = 0;
      if (!canAnimate()) return;
      const a = anim.current;
      const dt = a.last ? Math.min(0.05, (now - a.last) / 1000) : 0;
      a.last = now;
      let c = camRef.current;
      if (a.fly) {
        const next = a.fly(now);
        if (next) c = next; else a.fly = undefined;
      } else if (a.vel && !drag.current) {
        c = { ...c, lon: c.lon + a.vel.lon * dt, lat: clamp(c.lat + a.vel.lat * dt, -75, 75) };
        a.vel = { lon: a.vel.lon * Math.pow(0.04, dt), lat: a.vel.lat * Math.pow(0.04, dt) };
        if (Math.abs(a.vel.lon) + Math.abs(a.vel.lat) < 0.5) a.vel = undefined;
      } else if (rotationSpeed>0 && spinRef.current && !hovered.current && !focused.current && !reduced.current && !drag.current && !selectedStatus && !selPlace && c.zoom < 1.8 && now - a.idleSince > 8000) {
        c = { ...c, lon: c.lon + rotationSpeed * dt };
      }
      if (c !== camRef.current) update(c);
      if (canAnimate()) raf = requestAnimationFrame(tick);
    };
    const sync = () => {
      if (!canAnimate()) { cancelAnimationFrame(raf); raf = 0; return; }
      if (raf) return;
      anim.current.last = 0;
      raf = requestAnimationFrame(tick);
    };
    syncAnimation.current = sync;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); });
    if (wrap.current) io.observe(wrap.current);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      cancelAnimationFrame(raf); io.disconnect();
      document.removeEventListener("visibilitychange", sync);
      syncAnimation.current = null;
    };
  }, [spin, selectedStatus, selPlace, update, rotationSpeed]);

  const flyTo = useCallback((center: LonLat, zoom: number) => {
    const from = camRef.current;
    const to = { lon: center[0], lat: center[1], zoom: clamp(zoom, MIN_Z, MAX_Z) };
    if (reduced.current) { update(to); return; }
    const interp = geoInterpolate([from.lon, from.lat], center);
    const dist = geoDistance([from.lon, from.lat], center) / Math.PI; // 0..1
    const dur = 800;
    const t0 = performance.now();
    anim.current.vel = undefined;
    anim.current.fly = (now) => {
      const t = Math.min(1, (now - t0) / dur);
      const e = ease(t);
      const [lon, lat] = interp(e);
      const dip = 1 - Math.min(0.55, dist * 1.4) * Math.sin(Math.PI * e);
      const z = Math.exp(Math.log(from.zoom) + (Math.log(to.zoom) - Math.log(from.zoom)) * e) * dip;
      if (t >= 1) { anim.current.fly = undefined; return to; }
      return { lon, lat, zoom: Math.max(MIN_Z, z) };
    };
    // The last frame lands on target; cancelled flights cannot later move the camera.
    syncAnimation.current?.();
  }, [update]);
  useImperativeHandle(ref, () => ({ flyTo }), [flyTo]);

  /* gestures */
  const onPointerDown = (e: React.PointerEvent) => {
    anim.current.fly = undefined; anim.current.vel = undefined; anim.current.idleSince = performance.now();
    const d: Drag = drag.current ?? { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, pts: new Map() };
    d.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (d.pts.size === 2) { const [a, b] = [...d.pts.values()]; d.pinch = Math.hypot(a.x - b.x, a.y - b.y); }
    drag.current = d;
    suppressClick.current = false;
    syncAnimation.current?.();
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !d.pts.has(e.pointerId)) return;
    const prev = d.pts.get(e.pointerId)!;
    d.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const c = camRef.current;
    if (d.pts.size === 2 && d.pinch) {
      const [a, b] = [...d.pts.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      update({ ...c, zoom: clamp(c.zoom * (dist / d.pinch), MIN_Z, MAX_Z) });
      d.pinch = dist; d.moved = true;
      return;
    }
    const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) return;
    d.moved = true;
    const k = 57.3 / (R0 * c.zoom);
    const next = { ...c, lon: c.lon - dx * k, lat: clamp(c.lat + dy * k, -75, 75) };
    const dtv = Math.max(1, e.timeStamp - (d.t ?? e.timeStamp - 16)) / 1000;
    d.t = e.timeStamp;
    anim.current.vel = reduced.current ? undefined : { lon: (-dx * k) / dtv, lat: (dy * k) / dtv };
    update(next);
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    d.pts.delete(e.pointerId);
    if (d.moved) suppressClick.current = true;
    if (d.pts.size === 0) {
      drag.current = null;
      anim.current.idleSince = performance.now();
      if (!d.moved) anim.current.vel = undefined;
    } else d.pinch = undefined;
    syncAnimation.current?.();
  };
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      anim.current.fly = undefined;
      anim.current.idleSince = performance.now();
      const c = camRef.current;
      update({ ...c, zoom: clamp(c.zoom * Math.exp(-e.deltaY * 0.0016), MIN_Z, MAX_Z) });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [update]);
  const onDoubleClick = (e: React.MouseEvent) => {
    if((e.target as Element).closest("button,[role=button]"))return;
    const rect = wrap.current!.getBoundingClientRect();
    const p = projection.invert?.([e.clientX - rect.left, e.clientY - rect.top]);
    if (p) flyTo(p as LonLat, camRef.current.zoom * 2);
  };
  const onKey = (e: React.KeyboardEvent) => {
    const c = camRef.current, step = 12 / c.zoom;
    const map: Record<string, Cam> = {
      ArrowLeft: { ...c, lon: c.lon - step }, ArrowRight: { ...c, lon: c.lon + step },
      ArrowUp: { ...c, lat: clamp(c.lat + step, -75, 75) }, ArrowDown: { ...c, lat: clamp(c.lat - step, -75, 75) },
      "+": { ...c, zoom: clamp(c.zoom * 1.4, MIN_Z, MAX_Z) }, "=": { ...c, zoom: clamp(c.zoom * 1.4, MIN_Z, MAX_Z) }, "-": { ...c, zoom: clamp(c.zoom / 1.4, MIN_Z, MAX_Z) },
    };
    if (map[e.key]) { e.preventDefault(); anim.current.fly=undefined;anim.current.vel=undefined;anim.current.idleSince = performance.now(); update(map[e.key]); }
  };
  const zoomBy = (f: number) => flyTo([camRef.current.lon, camRef.current.lat], camRef.current.zoom * f);
  const click = (fn: () => void) => () => { if (suppressClick.current) { suppressClick.current = false; return; } fn(); };
  const keys = (fn: () => void) => (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); fn(); } };

  /* overlay geometry */
  const center: LonLat = [cam.lon, cam.lat];
  const vis = (c: LonLat) => Math.cos(geoDistance(c, center));
  const path = geoPath(projection);
  const showNames = cam.zoom >= 2.6;

  return (
    <div className="globe" ref={wrap} tabIndex={0} role="application" data-longitude={cam.lon.toFixed(4)} data-latitude={cam.lat.toFixed(4)} data-zoom={cam.zoom.toFixed(4)}
      aria-label="Interactive globe. Drag or use arrow keys to rotate, scroll or plus and minus to zoom. Published coverage is also available in the location list."
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onPointerEnter={()=>{hovered.current=true;syncAnimation.current?.();}} onPointerLeave={e=>{onPointerUp(e);hovered.current=false;anim.current.idleSince=performance.now();syncAnimation.current?.();}} onFocusCapture={()=>{focused.current=true;syncAnimation.current?.();}} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node)){focused.current=false;anim.current.idleSince=performance.now();syncAnimation.current?.();}}} onDoubleClick={onDoubleClick} onKeyDown={onKey}>
      <canvas ref={canvas} className="globe-canvas" style={{ width: size.w, height: size.h }} aria-hidden="true" />
      {mounted && <svg className="globe-svg" width={size.w} height={size.h} viewBox={`0 0 ${size.w} ${size.h}`}>
        <defs>
          <radialGradient id={goldId}><stop offset="0%" stopColor="#f1bb3e" stopOpacity="0.55" /><stop offset="100%" stopColor="#f1bb3e" stopOpacity="0" /></radialGradient>
          <pattern id={hatchId} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="var(--ink-500)" fillOpacity=".35"/><path d="M0 0V6" stroke="#DCE5E0" strokeWidth="1" opacity=".6"/></pattern>
        </defs>
        {showBorders&&boundaries&&<path className="globe-country-borders" d={path(boundaries.borders)||""} fill="none" stroke="#C9C2B0" strokeWidth=".5" opacity=".55" aria-hidden="true"/>}
        {statusEntries.map(entry=>{
          const geometry=!entry.regionName?boundaries?.countries.find(c=>c.code===entry.country.countryCode)?.geometry:undefined;
          const fill=entry.status==="active_conflict"?"var(--danger-700)":entry.status==="high_tension"?"var(--warning-700)":`url(#${hatchId})`;
          return geometry?<path key={entry.id+"-fill"} d={path(geometry)||""} fill={fill} fillOpacity={entry.status==="watch"?1:.35} stroke={fill} strokeWidth="1" className="globe-status-country" aria-hidden="true"/>:null;
        })}
        {statusGroups.map(entries=>{
          const entry=entries.find(e=>e.id===selectedStatus)||entries[0],lead=entries[0],coord:[number,number]=[entry.country.lon,entry.country.lat],v=vis(coord);if(v<.1)return null;
          const projected=projection(coord);if(!projected)return null;const [x,y]=projected;if(x<-22||x>size.w+22||y<-22||y>size.h+22)return null;
          const label=entries.length>1?`${entry.country.name}: ${entries.length} editorial status entries`:`${entry.regionName?entry.regionName+", ":""}${entry.country.name}: ${globeStatusLabels[entry.status]}`;
          return <g key={entry.country.id} className="globe-status-marker" data-status={lead.status} data-status-entry={entry.id} transform={`translate(${x} ${y-30})`} role="button" tabIndex={0} aria-label={label} aria-pressed={entries.some(e=>e.id===selectedStatus)} onClick={click(()=>onStatus?.(entry.id))} onKeyDown={keys(()=>onStatus?.(entry.id))}>
            <circle r="22" fill="transparent"/><path d="M0 12V30" stroke="#DCE5E0" strokeWidth="1"/><circle r={entries.length>1?12:9} fill={lead.status==="active_conflict"?"var(--danger-700)":lead.status==="high_tension"?"var(--warning-700)":"var(--ink-500)"} stroke="#fff" strokeWidth="1.5"/>{entries.length>1?<text textAnchor="middle" dy=".35em" fill="#fff" fontSize="11">{entries.length}</text>:entry.status==="watch"?<path d="M-4 4L4-4M-4-1L1-6M1 6L6 1" stroke="#fff" strokeWidth="1"/>:<text textAnchor="middle" dy=".35em" fill="#fff" fontSize="12">!</text>}
          </g>;
        })}

        <g className="atlas-pins" data-on={showCover} aria-hidden={!showCover}>
          {places.filter((p) => p.stories.length).map((p) => {
            const v = vis(p.coord);
            if (v < 0.1) return null;
            const [x, y] = projection(p.coord)!;
            if (x < -22 || x > size.w + 22 || y < -22 || y > size.h + 22) return null;
            const n = p.count??p.stories.length;
            const r = (n===1?4:n<=5?6:n<=20?8:10)*(showNames?1.25:1);
            const on = selPlace?.id === p.id;
            const fade = selPlace && !on;
            const name = (showNames && cam.zoom >= 3.2) || on || hover === p.id;
            const lx = p.label === "left" ? -(r + 8) : p.label === "above" ? 0 : r + 8;
            const ly = p.label === "above" ? -(r + 10) : 0;
            return (
              <g key={p.id} data-coverage-location={p.id} data-recency={p.recency} className={`pin${on ? " sel" : ""}${fade ? " dim" : ""}`} transform={`translate(${x} ${y})`} style={{ opacity: Math.min(1, v * 2.5) }}
                role="button" tabIndex={showCover ? 0 : -1} aria-label={`${p.name}: ${n} ${n === 1 ? "item" : "items"}`} aria-pressed={on}
                onClick={click(() => onPlace(p))} onKeyDown={keys(() => onPlace(p))} onPointerEnter={() => {setHover(p.id);onHover?.(p);}} onPointerLeave={() => {setHover(null);onHover?.(null);}} onFocus={()=>{setHover(p.id);onHover?.(p);}} onBlur={()=>{setHover(null);onHover?.(null);}}>
                <circle r={Math.max(22,r+5)} fill="transparent"/>
                <circle r={r * 2.8} fill={`url(#${goldId})`} className="pin-halo" />
                <circle r={r + 5} className="pin-ring" />
                <circle r={r} className="pin-core" />
                {showNames && <text className="pin-n" dy="0.35em" textAnchor="middle">{n}</text>}
                {name && <text className="pin-name" x={lx} y={ly} dy="0.35em" textAnchor={p.label === "left" ? "end" : p.label === "above" ? "middle" : "start"}>{p.name}</text>}
              </g>
            );
          })}
        </g>
      </svg>}

      <div className="globe-ctrl" onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" onClick={() => zoomBy(1.6)} aria-label="Zoom in"><Plus size={18} aria-hidden="true"/></button>
        <button type="button" onClick={() => zoomBy(1 / 1.6)} aria-label="Zoom out"><Minus size={18} aria-hidden="true"/></button>
        <button type="button" onClick={() => {
          spinRef.current=!spinRef.current;
          if (!spinRef.current) { anim.current.fly = undefined; anim.current.vel = undefined; }
          setSpin(spinRef.current);syncAnimation.current?.();
        }} disabled={reducedMotion||rotationSpeed===0} aria-pressed={!spin||rotationSpeed===0} aria-label={rotationSpeed===0?"Automatic rotation disabled":spin ? "Pause rotation" : "Resume rotation"}>{spin?<Pause size={17} aria-hidden="true"/>:<Play size={17} aria-hidden="true"/>}</button>
        <button type="button" onClick={()=>flyTo([initial.lon,initial.lat],initial.zoom)} aria-label="Reset view"><RotateCcw size={18} aria-hidden="true"/></button>
      </div>
      <p className="globe-hint" aria-hidden="true">Drag to rotate · scroll to zoom · double-click to dive in</p>
    </div>
  );
});
