"use client";

import { useEffect, useState } from "react";

/** Sticky contents with the current section highlighted, reading progress and text size. */
export function PaperToc({ items }: { items: { id: string; label: string }[] }) {
  const [active, setActive] = useState(items[0]?.id);
  const [progress, setProgress] = useState(0);
  const [size, setSize] = useState(1);

  useEffect(() => {
    const els = items.map((i) => document.getElementById(i.id)).filter((e): e is HTMLElement => !!e);
    const io = new IntersectionObserver((entries) => {
      const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (vis[0]) setActive(vis[0].target.id);
    }, { rootMargin: "-90px 0px -65% 0px" });
    els.forEach((e) => io.observe(e));
    const body = document.querySelector<HTMLElement>(".pr-body");
    const onScroll = () => {
      if (!body) return;
      const r = body.getBoundingClientRect();
      setProgress(Math.min(1, Math.max(0, (window.innerHeight * 0.4 - r.top) / r.height)));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { io.disconnect(); window.removeEventListener("scroll", onScroll); };
  }, [items]);

  useEffect(() => {
    document.querySelector<HTMLElement>(".pr-body")?.style.setProperty("--pr-scale", String(size));
  }, [size]);

  return (
    <nav className="pr-toc" aria-label="Contents">
      <div className="pr-progress" aria-hidden="true"><span style={{ transform: `scaleX(${progress})` }} /></div>
      <p className="pr-toc-h">Contents <span>{Math.round(progress * 100)}% read</span></p>
      <ol role="list">
        {items.map((i) => (
          <li key={i.id}><a href={`#${i.id}`} aria-current={active === i.id ? "true" : undefined}>{i.label}</a></li>
        ))}
      </ol>
      <div className="pr-size" role="group" aria-label="Text size">
        <span>Text</span>
        {[0.92, 1, 1.12].map((s, i) => (
          <button key={s} type="button" aria-pressed={size === s} onClick={() => setSize(s)} style={{ fontSize: 12 + i * 3 }}>A</button>
        ))}
      </div>
    </nav>
  );
}
