"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

/** Sticky contents list that follows the section in view; a collapsible list on small screens. */
export function PolicyToc({ items,otherPolicies=[] }: { items: { id: string; label: string }[];otherPolicies?:{href:string;label:string}[] }) {
  const [active, setActive] = useState(items[0]?.id);
  useEffect(() => {
    // The current section is the last one whose heading has scrolled past the sticky header.
    const els = items.map((i) => document.getElementById(i.id)).filter((e): e is HTMLElement => !!e);
    let frame = 0;
    const update = () => {
      frame = 0;
      // The root already reserves space for the sticky header on anchor navigation.
      const line = (Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) + 2;
      const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
      const current = atEnd ? els.at(-1) : els.filter((e) => e.getBoundingClientRect().top <= line).at(-1);
      setActive((current ?? els[0])?.id);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    addEventListener("hashchange", onScroll);
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      removeEventListener("hashchange", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [items]);
  const list = (
    <ol role="list">
      {items.map((i) => <li key={i.id}><a href={`#${i.id}`} aria-current={active === i.id ? "location" : undefined}>{i.label}</a></li>)}
    </ol>
  );
  const related=otherPolicies.length>0&&<div className="pol-related"><p>Other policies</p><ul role="list">{otherPolicies.map(p=><li key={p.href}><Link href={p.href}>{p.label}</Link></li>)}</ul></div>;
  return (
    <>
      <nav className="pol-toc pol-toc-wide" aria-label="Contents"><p>On this page</p>{list}{related}</nav>
      <details className="pol-toc pol-toc-narrow"><summary>On this page</summary>{list}{related}</details>
    </>
  );
}
