"use client";

import {readerEvent} from "@/lib/reader-events";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Pause, Play } from "lucide-react";
import type { NewsroomPost } from "@psf/contracts";

const time = (date: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi" }).format(new Date(date));

export function NewsroomTicker({ items, unavailable = false,title='Newsroom',action={label:'View all',href:'/newsroom'} }: { items: NewsroomPost[]; unavailable?: boolean;title?:string;action?:{label:string;href:string} }) {
  const [start, setStart] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const engaged = hovered || focused;
  const panel = useRef<HTMLElement>(null);
  const count = items.length;
  const move = (direction: number) => setStart((s) => count ? (s + direction + count) % count : 0);
  useEffect(() => {
    if (count <= 5 || paused || engaged) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let timer: ReturnType<typeof setInterval> | undefined;
    const sync = () => {
      clearInterval(timer);
      if (!reduced.matches && document.visibilityState === "visible") timer = setInterval(() => setStart((s) => (s + 1) % count), 5000);
    };
    sync(); reduced.addEventListener("change", sync); document.addEventListener("visibilitychange", sync);
    return () => { clearInterval(timer); reduced.removeEventListener("change", sync); document.removeEventListener("visibilitychange", sync); };
  }, [count, paused, engaged]);
  const shown = Array.from({ length: Math.min(5, count) }, (_, i) => items[(start + i) % count]);
  return (
    <aside className="home-newsroom" aria-labelledby="home-newsroom-heading" ref={panel}
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false); }}>
      <div className="home-newsroom-head"><h2 id="home-newsroom-heading">{title}</h2><Link href={action.href}>{action.label}</Link></div>
      {shown.length ? <ol role="list" className="home-newsroom-items">
        {shown.map((n) => <li key={n.id}><Link href={"/newsroom/" + n.slug} onClick={()=>readerEvent("ticker_click",n.slug)}>
          <span className="newsroom-meta">{n.breaking && <span className="breaking-label">Breaking</span>}<time dateTime={n.publishedAt}>{time(n.publishedAt)} PKT</time>{n.location && <span>{n.location}</span>}</span>
          <strong>{n.headline}</strong>
        </Link></li>)}
      </ol> : <div className="home-newsroom-empty">
        <h3>{unavailable ? "Updates are temporarily unavailable" : "News from the PSF newsroom"}</h3>
        <p>{unavailable ? "Please try again shortly. Our articles remain available below." : "New statements, developments and short updates will appear here."}</p>
        <Link href="/latest">Explore our latest articles</Link>
      </div>}
      {count > 5 && <div className="newsroom-controls">
        <button type="button" className="icon-btn" aria-label="Previous newsroom item" onClick={() => { setPaused(true); move(-1); }}><ArrowUp size={18} strokeWidth={1.5} /></button>
        <button type="button" className="icon-btn" aria-label="Next newsroom item" onClick={() => { setPaused(true); move(1); }}><ArrowDown size={18} strokeWidth={1.5} /></button>
        <button type="button" className="icon-btn" aria-label={paused ? "Resume newsroom rotation" : "Pause newsroom rotation"} aria-pressed={paused} onClick={() => setPaused((p) => !p)}>{paused ? <Play size={16} /> : <Pause size={16} />}</button>
      </div>}
    </aside>
  );
}
