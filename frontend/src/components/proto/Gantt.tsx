/* Ported from the team lead's prototype (components/dash/Gantt.tsx). Overlapping bookings stack so none is hidden. */
import Link from "next/link";
import clsx from "clsx";

export type GanttKind = "live" | "scheduled" | "ended" | "hold";
export type GanttBar = { id: string; label: string; title: string; href: string; from: number; to: number; kind: GanttKind };
const K: Record<GanttKind, string> = { live: "bg-brand-700 text-white", scheduled: "bg-info-50 text-info-700 ring-1 ring-info-700/30", ended: "bg-canvas text-ink-500 ring-1 ring-line", hold: "bg-attn-50 text-attn-700 ring-1 ring-attn-700/30" };

/** Positions are fractions of the period, so a booking can start part way through a day. */
export function Gantt({ days, rows, legend, label }: { days: { key: string; label: string; today: boolean }[]; rows: { key: string; name: string; bars: GanttBar[] }[]; legend: [GanttKind, string][]; label: string }) {
  const count = days.length, today = days.findIndex((d) => d.today);
  return (
    <div>
      <div className="overflow-x-auto no-scrollbar rounded-[22px] bg-white shadow-soft" role="region" aria-label={label} tabIndex={0}>
        <div className={clsx("p-4", count > 10 ? "min-w-[860px]" : "min-w-[640px]")}>
          <div className="grid gap-y-1.5" style={{ gridTemplateColumns: `180px repeat(${count}, minmax(0,1fr))` }}>
            <div className="sticky left-0 z-10 bg-white" />
            {days.map((d) => <div key={d.key} className={clsx("text-center text-[11.5px] font-semibold py-1.5 rounded-md tabular-nums", d.today ? "bg-brand-800 text-white" : "text-ink-500")}>{d.label}</div>)}
            {rows.map((r) => {
              const lanes: number[] = [];
              const placed = r.bars.map((b) => { let lane = lanes.findIndex((end) => end <= b.from); if (lane < 0) lane = lanes.length; lanes[lane] = b.to; return { ...b, lane }; });
              return (
                <div key={r.key} className="contents">
                  <div className="text-[13px] font-semibold text-ink-700 pr-3 py-2 truncate sticky left-0 z-10 bg-white" title={r.name}>{r.name}</div>
                  <div className="relative rounded-lg bg-canvas/60" style={{ gridColumn: `2 / span ${count}`, height: Math.max(1, lanes.length) * 36 + 4 }}>
                    {today >= 0 && <div aria-hidden className="absolute inset-y-0 w-0.5 bg-brand-500/40" style={{ left: `${((today + 0.5) / count) * 100}%` }} />}
                    {placed.map((b) => (
                      <Link key={b.id} href={b.href} prefetch={false} title={b.title} aria-label={b.title}
                        className={clsx("absolute h-8 rounded-md px-2 text-[12px] font-semibold flex items-center overflow-hidden no-underline focus-visible:outline-2", K[b.kind])}
                        style={{ left: `${(b.from / count) * 100}%`, width: `${((b.to - b.from) / count) * 100}%`, top: 4 + b.lane * 36 }}><span className="truncate">{b.label}</span></Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <ul aria-label="Booking states" className="mt-3 flex flex-wrap gap-4 text-[12.5px] text-ink-600">{legend.map(([k, l]) => <li key={k} className="inline-flex items-center gap-2"><span aria-hidden className={clsx("w-5 h-3 rounded", K[k])} />{l}</li>)}</ul>
    </div>
  );
}
