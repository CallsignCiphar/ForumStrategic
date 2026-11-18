import Link from "next/link";
import clsx from "clsx";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PageHead } from "@/components/workspace/WorkspaceKit";
import { privateApi, requireWorkspaceUser } from "@/lib/account-server";
import type { FeaturedOverview, FeaturedPlacement } from "@/lib/featured";
import { formatDateRange } from "@/lib/format";
import { workspaceDate } from "@/lib/workspace";
import { btn } from "@/components/ui";

export const metadata = { title: "Slot timeline" };
const dayMs = 86_400_000;
const pktHourOffset = 5 * 3_600_000;
const pktDay = (value: number) => Math.floor((value + pktHourOffset) / dayMs);
const isoDay = (value: number) => new Date(value * dayMs).toISOString().slice(0, 10);
const style = {
  live: "bg-brand-700 text-white",
  scheduled: "bg-info-50 text-info-700 ring-1 ring-info-700/30",
  expired: "bg-danger-50 text-danger-700 ring-1 ring-danger-700/40",
  ended: "bg-canvas text-ink-600 ring-1 ring-line",
};
const legend = [
  ["live", "Live"], ["scheduled", "Scheduled"], ["expired", "Expired, still in slot"], ["ended", "Ended"],
] as const;
type Kind = keyof typeof style;
type Bar = { id: string; label: string; interval: string; from: number; to: number; kind: Kind; };

function barsFor(placements: FeaturedPlacement[], current: string | undefined, from: number, to: number, now: number) {
  return placements.flatMap(placement => {
    const begin = Date.parse(placement.startsAt);
    const finish = placement.endedAt || placement.endsAt;
    const end = finish ? Date.parse(finish) : to * dayMs - pktHourOffset;
    const bar = (start: number, stop: number, kind: Kind): Bar[] => {
      if (stop <= start) return [];
      const first = Math.max(from, pktDay(start)), last = Math.min(to - 1, pktDay(stop - 1));
      return first <= last ? [{ id: placement.id + kind, label: placement.title, interval: workspaceDate(new Date(start)) + " – " + workspaceDate(new Date(stop)), from: first, to: last + 1, kind }] : [];
    };
    switch (placement.state) {
      case "scheduled": return bar(begin, end, "scheduled");
      case "active": return bar(begin, end, "live");
      case "holding": return [
        ...bar(begin, end, "ended"),
        ...(placement.id === current ? bar(end, now, "expired") : []),
      ];
      default: return bar(begin, end, "ended");
    }
  }).sort((left, right) => left.from - right.from || left.to - right.to);
}

export default async function Page({ searchParams }: { searchParams: Promise<{ view?: string; offset?: string; page?: string }> }) {
  await requireWorkspaceUser("featured.manage");
  const [data, params] = await Promise.all([privateApi<FeaturedOverview>("/admin/featured"), searchParams]);
  const pageNames = [...new Set(data.slots.map(slot => slot.page))];
  const page = params.page === "all" || pageNames.includes(params.page ?? "") ? params.page! : "Home";
  const slots = data.slots.filter(slot => page === "all" || slot.page === page);
  const now = Date.parse(data.generatedAt), today = pktDay(now), month = params.view === "month";
  const requestedOffset = Number(params.offset ?? 0);
  const offset = Number.isInteger(requestedOffset) ? Math.max(-2, Math.min(12, requestedOffset)) : 0;
  const date = new Date(today * dayMs);
  const from = month ? Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1) / dayMs : today - 4 + offset * 14;
  const to = month ? Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset + 1, 1) / dayMs : from + 14;
  const days = to - from;
  const href = (view: string, nextOffset: number, nextPage = page) =>
    "/admin/featured/timeline?" + new URLSearchParams({ view, offset: String(nextOffset), page: nextPage });
  const view = month ? "month" : "fortnight";

  return <>
    <PageHead title="Slot timeline" crumbs={[{ label: "Featured and Top Stories", href: "/admin/featured" }, { label: "Timeline" }]}
      desc={formatDateRange(isoDay(from), isoDay(to - 1)) + " · PKT"} actions={
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-full bg-canvas p-1" aria-label="Timeline period">
          {(["fortnight", "month"] as const).map(option => <Link key={option} href={href(option, 0)} prefetch={false} aria-current={view === option ? "page" : undefined}
            className={clsx("grid h-8 place-items-center rounded-full px-3 text-[13px] font-semibold", view === option ? "bg-white text-brand-800 shadow-soft" : "text-ink-500")}>{option === "month" ? "Month" : "2 weeks"}</Link>)}
        </div>
        {offset > -2 && <Link href={href(view, offset - 1)} prefetch={false} aria-label="Previous timeline period" className="grid size-10 place-items-center rounded-full bg-white ring-1 ring-line"><ChevronLeft className="size-4" aria-hidden /></Link>}
        {offset < 12 && <Link href={href(view, offset + 1)} prefetch={false} aria-label="Next timeline period" className="grid size-10 place-items-center rounded-full bg-white ring-1 ring-line"><ChevronRight className="size-4" aria-hidden /></Link>}
      </div>
    }/>
    <nav aria-label="Timeline pages" className="mb-5 flex flex-wrap gap-2">
      {[["all", "All pages"], ...pageNames.map(name => [name, name])].map(([value, label]) =>
        <Link key={value} href={href(view, offset, value)} prefetch={false} className={btn(page === value ? "primary" : "secondary", "sm", "rounded-full")} aria-current={page === value ? "page" : undefined}>{label}</Link>)}
    </nav>
    <div role="region" aria-label="Featured booking timeline" tabIndex={0} className="relative overflow-x-auto rounded-[22px] bg-white shadow-soft">
      <div className="p-4" style={{ minWidth: Math.max(860, 180 + days * 36) }}>
        <div className="grid gap-y-1.5" style={{ gridTemplateColumns: `180px repeat(${days},minmax(0,1fr))` }}>
          <span className="sr-only">Position</span>
          <div />
          {Array.from({ length: days }, (_, index) => {
            const day = from + index;
            return <time key={day} dateTime={isoDay(day)} className={clsx("rounded-md py-1.5 text-center text-[11.5px] font-semibold tabular-nums", day === today ? "bg-brand-800 text-white" : "text-ink-500")}>{Number(isoDay(day).slice(-2))}</time>;
          })}
          {slots.flatMap(slot => slot.positions.map(position => {
            const title = slot.name + (slot.positions.length > 1 ? " " + position.position : "");
            const bars = barsFor(position.history, position.current?.id, from, to, now);
            // Use a separate lane when two bookings occupy part of the same PKT day.
            const lanes: Bar[][] = [];
            for (const bar of bars) {
              const lane = lanes.find(entries => entries[entries.length - 1].to <= bar.from);
              if (lane) lane.push(bar);
              else lanes.push([bar]);
            }
            return <div key={slot.key + ":" + position.position} className="contents">
              <Link href={"/admin/featured?slot=" + encodeURIComponent(slot.key)} prefetch={false} title={slot.page + " / " + title}
                className="sticky left-0 z-10 truncate bg-white py-2 pr-3 text-[13px] font-semibold text-ink-700 hover:text-brand-700">{title}</Link>
              <div className="relative grid gap-1 rounded-lg bg-canvas/60" style={{ gridColumn: `2 / span ${days}` }}>
                {today >= from && today < to && <span className="pointer-events-none absolute inset-y-0 z-0 w-0.5 bg-brand-500/40" aria-hidden style={{ left: `${(today - from + 0.5) / days * 100}%` }} />}
                {lanes.length === 0 && <div className="h-10"><span className="sr-only">No placements in this period</span></div>}
                {lanes.map((entries, index) => <div key={index} className="relative h-10">
                  {entries.map(bar => <div key={bar.id} title={bar.label + " · " + bar.interval}
                    className={clsx("absolute inset-y-1 flex min-w-0 items-center overflow-hidden rounded-md px-2 text-[12px] font-semibold", style[bar.kind])}
                    style={{ left: `calc(${(bar.from - from) / days * 100}% + 2px)`, width: `calc(${(bar.to - bar.from) / days * 100}% - 4px)` }}>
                    <span className="truncate">{bar.label}</span><span className="sr-only"> · {legend.find(entry => entry[0] === bar.kind)?.[1]} · {bar.interval}</span>
                  </div>)}
                </div>)}
              </div>
            </div>;
          }))}
        </div>
      </div>
    </div>
    <ul className="mt-3 flex flex-wrap gap-4 text-[12.5px] text-ink-600" aria-label="Placement states">
      {legend.map(([kind, label]) => <li key={kind} className="inline-flex items-center gap-2"><span className={clsx("h-3 w-5 rounded", style[kind])} aria-hidden />{label}</li>)}
    </ul>
    <p className="mt-3 text-[13px] text-ink-500">Current bookings and placements ended within the last 30 days. Gallery features are managed separately.</p>
  </>;
}
