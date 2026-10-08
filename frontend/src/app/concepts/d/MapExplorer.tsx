"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

export type MapStory = { slug: string; title: string; topic: string; format: string; date: string; year: number; image: string | null };
export type MapPlace = { id: string; name: string; theatre: string; x: number; y: number; stories: MapStory[] };

const YEARS = [2020, 2021, 2022, 2023, 2024];
const THEATRES = ["All", "Sea", "Western border", "Eastern front", "Interior"] as const;
const fmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

export function MapExplorer({
  w, h, places, beyond, labels, children,
}: {
  w: number; h: number; places: MapPlace[];
  beyond: { id: string; name: string; direction: string; stories: MapStory[] }[];
  labels: { text: string; x: number; y: number; kind: string }[];
  children: React.ReactNode; // static dot layer
}) {
  const [year, setYear] = useState(2024);
  const [theatre, setTheatre] = useState<(typeof THEATRES)[number]>("All");
  const [sel, setSel] = useState<string>("karachi");
  const [playing, setPlaying] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!playing) return;
    setYear(2020);
    let y = 2020;
    timer.current = setInterval(() => {
      y += 1;
      if (y > 2024) {
        setPlaying(false);
        return;
      }
      setYear(y);
    }, 1100);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [playing]);

  const visible = useMemo(
    () => places.map((p) => ({ ...p, live: p.stories.filter((s) => s.year <= year) })),
    [places, year],
  );
  const total = visible.reduce((n, p) => n + p.live.length, 0);
  const selected = visible.find((p) => p.id === sel) ?? visible[0];
  const beyondPlace = beyond.find((b) => b.id === sel);
  const panelStories = (beyondPlace ? beyondPlace.stories : selected.live).filter((s) => s.year <= year).slice().sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="mx">
      <div className="mx-stage">
        <svg viewBox={`0 0 ${w} ${h}`} className="mx-svg" role="img" aria-label="Map of Pakistan and its region with story locations">
          <defs>
            <radialGradient id="glow">
              <stop offset="0%" stopColor="#f1bb3e" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#f1bb3e" stopOpacity="0" />
            </radialGradient>
          </defs>
          {children}
          {labels.map((l) => (
            <text key={l.text} x={l.x} y={l.y} className={`mx-label k-${l.kind}`} textAnchor="middle">{l.text}</text>
          ))}
          {visible.map((p) => {
            const n = p.live.length;
            const on = n > 0;
            const dim = theatre !== "All" && p.theatre !== theatre;
            const r = 7 + Math.min(n, 6) * 2.4;
            return (
              <g
                key={p.id}
                className={`mx-pin${on ? " on" : ""}${dim ? " dim" : ""}${sel === p.id ? " sel" : ""}`}
                transform={`translate(${p.x} ${p.y})`}
                onClick={() => on && setSel(p.id)}
                role="button"
                tabIndex={on && !dim ? 0 : -1}
                aria-label={`${p.name}: ${n} ${n === 1 ? "story" : "stories"}`}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && on && setSel(p.id)}
              >
                <circle r={r * 3.2} fill="url(#glow)" className="mx-halo" />
                <circle r={r} className="mx-core" />
                <circle r={r + 7} className="mx-ring" />
                {on && <text className="mx-count" dy="0.35em" textAnchor="middle">{n}</text>}
                <text className="mx-name" x={r + 10} dy="0.35em">{p.name}</text>
              </g>
            );
          })}
        </svg>

        <div className="mx-beyond">
          {beyond.map((b) => (
            <button key={b.id} type="button" className={sel === b.id ? "on" : ""} onClick={() => setSel(b.id)}>
              {b.direction === "West" ? "← " : ""}{b.name}{b.direction === "East" ? " →" : ""}
              <span>{b.stories.filter((s) => s.year <= year).length}</span>
            </button>
          ))}
        </div>
      </div>

      <aside className="mx-panel" aria-live="polite">
        <p className="mx-panel-kicker">{beyondPlace ? `Beyond the map · ${beyondPlace.direction}` : selected.theatre}</p>
        <h2 className="mx-panel-title">{beyondPlace ? beyondPlace.name : selected.name}</h2>
        <p className="mx-panel-count">{panelStories.length} {panelStories.length === 1 ? "story" : "stories"} up to {year}</p>
        <ol className="mx-stories">
          {panelStories.map((s) => (
            <li key={s.slug}>
              <Link href={`/articles/${s.slug}`}>
                <span className="mx-thumb">{s.image ? <Image src={s.image} alt="" fill sizes="72px" /> : <span className="mx-thumb-ph">{s.format[0]}</span>}</span>
                <span>
                  <em>{s.topic} · {s.format}</em>
                  <strong>{s.title}</strong>
                  <time>{fmt.format(new Date(s.date))}</time>
                </span>
              </Link>
            </li>
          ))}
          {panelStories.length === 0 && <li className="mx-empty">No stories here yet in {year}. Move the timeline forward.</li>}
        </ol>
      </aside>

      <div className="mx-controls">
        <div className="mx-theatres" role="group" aria-label="Filter by theatre">
          {THEATRES.map((t) => (
            <button key={t} type="button" aria-pressed={theatre === t} onClick={() => setTheatre(t)}>{t}</button>
          ))}
        </div>
        <div className="mx-time">
          <button type="button" className="mx-play" onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause timeline" : "Play timeline"}>
            {playing ? "❚❚" : "▶"}
          </button>
          <div className="mx-years" role="radiogroup" aria-label="Show stories up to year">
            {YEARS.map((y) => (
              <button key={y} type="button" role="radio" aria-checked={y === year} className={y <= year ? "past" : ""} onClick={() => { setPlaying(false); setYear(y); }}>
                <span className="mx-tick" />{y}
              </button>
            ))}
            <span className="mx-track"><span style={{ width: `${((year - 2020) / 4) * 100}%` }} /></span>
          </div>
          <span className="mx-total"><strong>{total}</strong> stories on the map</span>
        </div>
      </div>
    </div>
  );
}
