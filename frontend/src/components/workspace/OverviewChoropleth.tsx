"use client";

import { useState } from "react";
import worldMap from "../../../../shared/data/analytics-world-map.json";

const ramp = ["#f0f8f3", "#dff1e6", "#bfe3cc", "#86cba1", "#3fa96a", "#10703a", "#04411f"];
const bucket = (count: number, peak: number) => count > 0 ? Math.max(1, Math.round(6 * count / peak)) : 0;

export function OverviewChoropleth({ countries }: { countries: { code: string; visitors: number }[] }) {
  const [hover, setHover] = useState<{ name: string; code: string } | null>(null);
  const counts = new Map(countries.map(({ code, visitors }) => [code, visitors]));
  const peak = Math.max(1, ...counts.values());
  return (
    <div>
      <div className="relative overflow-hidden rounded-2xl bg-canvas">
        <svg viewBox="0 0 800 400" className="h-auto w-full" role="img" aria-label="Daily unique visitors by country. Exact counts are in Top countries and cities.">
          {worldMap.countries.map(country => {
            const count = counts.get(country.code) ?? 0;
            return <path key={country.code} d={country.path} fill={ramp[bucket(count, peak)]} stroke="#fff" strokeWidth="0.5"
              onPointerEnter={() => setHover(country)} onPointerLeave={() => setHover(null)} className="transition-opacity hover:opacity-80" />;
          })}
          <path d={worldMap.borders} fill="none" stroke="#cfd8d2" strokeWidth=".5" pointerEvents="none" />
          <path d={worldMap.official.outline} fill="none" stroke="#5d6a63" strokeWidth=".65" pointerEvents="none" />
          <path d={worldMap.official.lineOfControl} fill="#5d6a63" pointerEvents="none" />
        </svg>
        {hover && <div className="pointer-events-none absolute top-3 left-3 rounded-xl bg-white px-3 py-2 text-[13px] shadow-pop ring-1 ring-line"><p className="font-semibold">{hover.name}</p>
          <p className="text-ink-600 tabular-nums">{(counts.get(hover.code) ?? 0).toLocaleString("en-GB")} visitors</p>
        </div>}
      </div>
      <div className="mt-2 flex items-center justify-end gap-1.5 text-[12px] text-ink-500">Fewer{ramp.map(color => <span key={color} className="size-3 rounded-[3px] ring-1 ring-line" style={{ background: color }} />)}More</div>
      <details className="mt-3 text-[12px] text-ink-500"><summary className="cursor-pointer">About this map</summary>
        <p className="mt-2">Approximate country lookup. Pakistan uses the official political-map depiction, including Jammu and Kashmir and Junagadh/Manavadar. The source Line of Control and undefined-frontier distinctions are retained. Other outlines use Natural Earth.</p>
      </details>
    </div>
  );
}
