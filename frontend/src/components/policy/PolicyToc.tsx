"use client";

import { useEffect, useState } from "react";

/** Sticky contents list that follows the section in view; a collapsible list on small screens. */
export function PolicyToc({ items }: { items: { id: string; label: string }[] }) {
  const [active, setActive] = useState(items[0]?.id);
  useEffect(() => {
    // The current section is the last one whose heading has scrolled past the sticky header.
    const els = items.map((i) => document.getElementById(i.id)).filter((e): e is HTMLElement => !!e);
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = 140;
      const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
      const current = atEnd ? els.at(-1) : els.filter((e) => e.getBoundingClientRect().top <= line).at(-1);
      setActive((current ?? els[0])?.id);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    addEventListener("scroll", onScroll, { passive: true });
    return () => { removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); };
  }, [items]);
  const list = (
    <ol role="list">
      {items.map((i) => <li key={i.id}><a href={`#${i.id}`} aria-current={active === i.id ? "location" : undefined}>{i.label}</a></li>)}
    </ol>
  );
  return (
    <>
      <nav className="pol-toc pol-toc-wide" aria-label="Contents"><p>On this page</p>{list}</nav>
      <details className="pol-toc pol-toc-narrow"><summary>On this page</summary>{list}</details>
    </>
  );
}
