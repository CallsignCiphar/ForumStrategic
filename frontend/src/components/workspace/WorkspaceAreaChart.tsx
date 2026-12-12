"use client";

import { useEffect, useRef, useState } from "react";

const nf = (n: number) => n.toLocaleString("en-GB");
/* Area/line chart, one shared y-axis, crosshair + tooltip on hover. Series colours validated (brand-600, info-700). */
export function AreaChart({ labels, series, height = 240, unit = "" }: { labels: string[]; series: { name: string; values: (number | null)[]; color?: string; previous?: boolean }[]; height?: number; unit?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(720);
  useEffect(() => { const el = box.current; if (!el) return; const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width)))); ro.observe(el); return () => ro.disconnect(); }, []);
  const H = W < 500 ? Math.round(height * 0.85) : height, pl = 40, pr = 8, pt = 12, pb = 26;
  const max = Math.max(4, ...series.flatMap((s) => s.values.flatMap(value => value === null ? [] : [value]))) * 1.1;
  const step = Math.pow(10, Math.floor(Math.log10(max / 4)));
  const tick = Math.ceil(max / 4 / step) * step;
  const top = tick * 4;
  const x = (i: number) => pl + (labels.length === 1 ? 0.5 : i / (labels.length - 1)) * (W - pl - pr);
  const y = (v: number) => pt + (1 - v / top) * (H - pt - pb);
  const colors = ["#10703a", "#1d5fb8", "#5b3fc4", "#5d6a63"];
  const fmt = (v: number) => (v >= 1000 ? `${Math.round(v / 100) / 10}k` : `${v}`);
  if (!labels.length || !series.some((s) => s.values.some((value) => value !== null && value > 0))) return <div ref={box} className="grid place-items-center rounded-2xl bg-canvas px-4" style={{ minHeight: H }}><p className="text-center text-[13px] text-ink-500">No measured traffic in this period.</p></div>;
  return (
    <div className="relative" ref={box}>
      {series.length > 1 && <div className="flex flex-wrap gap-4 mb-3 text-[13px] text-ink-600">{series.map((s, i) => <span key={s.name} className="inline-flex items-center gap-2"><span className="w-3 h-1 rounded-full" style={{ background: s.color ?? colors[i] }} />{s.name}</span>)}</div>}
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="w-full h-auto touch-pan-y" role="img" aria-label={`${series.map((s) => s.name).join(" and ")} chart`}
        onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W; setHover(Math.max(0, Math.min(labels.length - 1, Math.round(((px - pl) / (W - pl - pr)) * (labels.length - 1))))); }}
        onPointerLeave={() => setHover(null)}>
        {[0, 1, 2, 3, 4].map((k) => <g key={k}><line x1={pl} x2={W - pr} y1={y(k * tick)} y2={y(k * tick)} stroke="#e3e9e5" strokeDasharray={k ? "3 4" : undefined} /><text x={pl - 8} y={y(k * tick) + 4} textAnchor="end" fontSize="11" fill="currentColor" className="text-ink-600">{fmt(k * tick)}</text></g>)}
        {[...new Set([0, Math.floor((labels.length - 1) / 2), labels.length - 1])].map((i) => <text key={i} x={x(i)} y={H - 8} textAnchor={i === 0 ? "start" : i === labels.length - 1 ? "end" : "middle"} fontSize="11" fill="currentColor" className="text-ink-600">{labels[i]}</text>)}
        {series.map((s, si) => {
          const c = s.color ?? colors[si];
          const d = s.values.map((v, i) => v === null ? "" : `${i && s.values[i - 1] !== null ? "L" : "M"}${x(i)},${y(v)}`).join("");
          return <g key={s.name}>{s.values.length === 1 && s.values[0] !== null && <circle cx={x(0)} cy={y(s.values[0])} r="4" fill={c} />}{si === 0 && <path d={`${d}L${x(s.values.length - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill={c} opacity="0.1" />}<path d={d} fill="none" stroke={c} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.previous ? "5 4" : undefined} opacity={s.previous ? 0.65 : undefined} /></g>;
        })}
        {hover !== null && hover < labels.length && <g><line x1={x(hover)} x2={x(hover)} y1={pt} y2={y(0)} stroke="#5d6a63" strokeWidth="1" />{series.map((s, si) => s.values[hover] !== null && <circle key={s.name} cx={x(hover)} cy={y(s.values[hover])} r="5" fill={s.color ?? colors[si]} stroke="#fff" strokeWidth="2" />)}</g>}
      </svg>
      {hover !== null && hover < labels.length && (
        <div className="absolute top-8 pointer-events-none bg-white rounded-xl shadow-pop ring-1 ring-line px-3 py-2 text-[12.5px] min-w-32" style={{ left: `clamp(0px, calc(${(x(hover) / W) * 100}% - 64px), calc(100% - 140px))` }}>
          <p className="font-semibold text-ink-900">{labels[hover]}</p>
          {series.map((s, si) => <p key={s.name} className="flex items-center justify-between gap-3 text-ink-600"><span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: s.color ?? colors[si] }} />{s.name}</span><span className="font-semibold text-ink-900 tabular-nums">{s.values[hover] === null ? "None" : nf(s.values[hover])}{unit}</span></p>)}
        </div>
      )}
    </div>
  );
}
