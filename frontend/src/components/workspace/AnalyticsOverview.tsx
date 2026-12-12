"use client";

import { useState } from "react";
import clsx from "clsx";
import { ArrowDownUp, Eye, MousePointerClick, Search, Timer, UserPlus, Users } from "lucide-react";
import type { AnalyticsSection, ReaderAnalytics } from "@psf/contracts";
import { formatShortDate } from "@/lib/format";
import { AreaChart } from "./WorkspaceAreaChart";
import { BarList, Card, Stat, Tag } from "./WorkspaceKit";

type MetricRow = AnalyticsSection["rows"][number];

function duration(value: number) {
  const seconds = Math.round(value);
  const minutes = Math.floor(seconds / 60);
  return `${minutes}m ${String(seconds % 60).padStart(2, "0")}s`;
}

function delta(value: number, previous: number | null) {
  if (!previous) return;
  const percent = (value - previous) / previous * 100;
  return (percent >= 0 ? "+" : "−") + Math.abs(percent).toLocaleString("en-GB", { maximumFractionDigits: 1 }) + "%";
}

function plotRows(series: ReaderAnalytics["series"], weekly: boolean) {
  if (!weekly) return series;
  const buckets = new Map<string, { day: string; views: number; visitors: number }>();
  for (const row of series) {
    const date = new Date(row.day + "T12:00:00Z");
    date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
    const week = date.toISOString().slice(0, 10);
    const total = buckets.get(week);
    if (total) {
      total.views += row.views;
      total.visitors += row.visitors;
    } else {
      buckets.set(week, { day: week, views: row.views, visitors: row.visitors });
    }
  }
  return [...buckets.values()];
}

const breakdowns = [
  { id: "acquisition", title: "Traffic sources", column: "views", format: "Page views" },
  { id: "country", title: "Top countries", column: "visitors", format: "Daily unique visitors" },
  { id: "type", title: "Reads by type", column: "reads", format: "Reads" },
  { id: "device", title: "Devices", column: "views", format: "Share of measured page views" },
];

export function AnalyticsOverview({ report }: { report: ReaderAnalytics }) {
  const [interval, setInterval] = useState<"Daily" | "Weekly">("Daily");
  const { totals, previous } = report;
  const average = totals.views ? totals.duration / totals.views : null;
  const previousAverage = previous?.views ? previous.duration / previous.views : null;
  const contributors = report.kpis.find(metric => metric.id === "contributors-people");
  const points = plotRows(report.series, interval === "Weekly");
  // Compare equal day offsets even when the previous period starts on a different weekday.
  const alignedPrevious = report.previousSeries.slice(0, report.series.length).map((row, index) => ({ ...row, day: report.series[index].day }));
  const baseline = plotRows(alignedPrevious, interval === "Weekly");
  const chart = [
    { name: "Page views", values: points.map(point => point.views) },
    { name: "Visitors", values: points.map(point => point.visitors) },
    ...(baseline.length ? [
      { name: "Previous page views", values: points.map((_, index) => baseline[index]?.views ?? null), color: "#10703a", previous: true },
      { name: "Previous visitors", values: points.map((_, index) => baseline[index]?.visitors ?? null), color: "#1d5fb8", previous: true },
    ] : []),
  ];
  const top = report.sections.find(section => section.id === "top-content");

  return <>
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
      <Stat label="Visitors" value={totals.visitors.toLocaleString("en-GB")} delta={delta(totals.visitors, previous?.visitors ?? null)} icon={Users} tone="brand" />
      <Stat label="Page views" value={totals.views.toLocaleString("en-GB")} delta={delta(totals.views, previous?.views ?? null)} icon={Eye} />
      <Stat label="Reads" value={totals.reads.toLocaleString("en-GB")} delta={delta(totals.reads, previous?.reads ?? null)} icon={MousePointerClick} />
      <Stat label="Avg. time on page" value={average === null ? "None" : duration(average)} delta={average === null ? undefined : delta(average, previousAverage)} icon={Timer} />
      <Stat label="Contributing accounts" value={contributors?.value?.toLocaleString("en-GB") ?? "None"} delta={typeof contributors?.value === "number" ? delta(contributors.value, typeof contributors.previous === "number" ? contributors.previous : null) : undefined} icon={UserPlus} />
    </div>
    <Card className="mt-5" title="Traffic" action={
      <div role="group" aria-label="Traffic interval" className="inline-flex rounded-full bg-canvas p-1">
        {(["Daily", "Weekly"] as const).map(option => <button key={option} type="button" onClick={() => setInterval(option)}
          aria-pressed={interval === option} className={clsx("h-8 rounded-full px-3 text-[13px] font-semibold", interval === option ? "bg-white text-brand-800 shadow-soft" : "text-ink-500")}>{option}</button>)}
      </div>
    }>
      <AreaChart height={280} labels={points.map(point => formatShortDate(point.day + "T12:00:00Z").split(" ").slice(0, 2).join(" "))} series={chart} />
      <p className="mt-2 text-[12px] text-ink-500">{interval === "Weekly" ? "Weeks start on Monday. Visitor totals add the selected daily counts." : "Unique visitors are counted per PKT day."}</p>
    </Card>
    <TopContent rows={top?.rows ?? []} />
    <div className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
      {breakdowns.map(({ id, title, column, format }) => {
        const source = report.sections.find(section => section.id === id);
        const rows: [string, number][] = (source?.rows || []).map(row => [
          String(row.name ?? "Unknown").replace(/^./, first => first.toUpperCase()),
          id === "device" && totals.views ? Math.round(Number(row[column] ?? 0) / totals.views * 100) : Number(row[column] ?? 0),
        ]);
        return <Card key={id} title={title}><BarList rows={rows.slice(0, 5)} total={id === "device" ? 100 : undefined} />
          <p className="mt-3 text-[12.5px] text-ink-500">{rows.length ? format : "No measured data in this period."}</p>
        </Card>;
      })}
    </div>
  </>;
}

function TopContent({ rows }: { rows: MetricRow[] }) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const [sort, setSort] = useState("reads");
  const term = query.trim().toLowerCase();
  const types = [...new Set(rows.map(row => String(row.type || "")).filter(Boolean))];
  const matching = rows.filter(row => (!type || row.type === type) && `${row.title} ${row.author}`.toLowerCase().includes(term))
    .toSorted((a, b) => Number(b[sort]) - Number(a[sort]));
  return <section className="mt-5" aria-labelledby="analytics-overview-top-content">
    <h2 id="analytics-overview-top-content" className="mb-3 text-[18px] font-semibold">Top content</h2>
    <div className="mb-3 flex flex-wrap items-center gap-2 rounded-[22px] bg-white p-4 shadow-soft">
      <label className="relative min-w-40 flex-1 sm:max-w-80">
        <span className="sr-only">Search content</span><Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-500" aria-hidden />
        <input type="search" className="h-11 w-full rounded-full bg-canvas pr-4 pl-9 text-[14px] ring-1 ring-line" placeholder="Search content" value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      <label className="max-w-full">
        <span className="sr-only">Type</span><select className="h-11 max-w-full rounded-full bg-canvas pl-3 text-[14px] ring-1 ring-line" value={type} onChange={event => setType(event.target.value)}>
          <option value="">All types</option>{types.map(kind => <option className="capitalize" key={kind} value={kind}>{kind.replace(/^./, first => first.toUpperCase())}</option>)}
        </select>
      </label>
      <label className="relative ml-auto">
        <span className="sr-only">Sort top content</span><ArrowDownUp className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-ink-500" aria-hidden /><select className="h-11 rounded-full bg-canvas pl-8 text-[14px] ring-1 ring-line" value={sort} onChange={event => setSort(event.target.value)}>
          <option value="reads">Reads</option><option value="readTime">Avg. time</option>
        </select>
      </label>
      <p role="status" className="basis-full border-t border-line pt-2 text-[12px] text-ink-500">{matching.length} {matching.length === 1 ? "item" : "items"}</p>
    </div>
    <div className="overflow-hidden rounded-[22px] bg-white shadow-soft">
      {matching.length ? <>
        <table className="hidden w-full text-left sm:table">
          <thead className="bg-canvas text-[13px] text-ink-500"><tr><th className="px-4 py-3">Title</th><th className="px-4 py-3">Type</th><th className="px-4 py-3 text-right">Reads</th><th className="px-4 py-3 text-right">Avg. time</th></tr></thead>
          <tbody>{matching.map((row, index) => <tr key={index} className="border-t border-line">
            <th scope="row" className="px-4 py-3 text-[14.5px] font-semibold">{row.title}<span className="block text-[12.5px] font-normal text-ink-500">{row.author}</span></th>
            <td className="px-4 py-3 capitalize"><Tag>{row.type || "Unknown"}</Tag></td><td className="px-4 py-3 text-right font-semibold tabular-nums">{Number(row.reads).toLocaleString("en-GB")}</td>
            <td className="px-4 py-3 text-right whitespace-nowrap text-ink-600 tabular-nums">{duration(Number(row.readTime))}</td>
          </tr>)}</tbody>
        </table>
        <ul aria-label="Top content" className="divide-y divide-line sm:hidden">{matching.map((row, index) => <li key={index} className="flex items-center gap-3 px-4 py-3">
          <span className="flex-1 break-words text-[14.5px] font-semibold">{row.title}<span className="mt-1 block text-[12px] font-normal text-ink-500">{row.author}{row.author && row.type && " · "}{row.type} · {duration(Number(row.readTime))}</span></span>
          <span className="shrink-0 text-[13px] font-semibold tabular-nums">{Number(row.reads).toLocaleString("en-GB")} reads</span>
        </li>)}</ul>
      </> : <p className="p-5 text-[13px] text-ink-500" role="status">{rows.length ? "No content matches these filters." : "No measured content in this period."}</p>}
    </div>
  </section>;
}
