"use client";
import { useEffect, useRef, type ReactNode } from "react";

/** Keep the active tab visible on narrow screens without moving the page vertically. */
export function WorkspaceTabs({ children, label, active, className="workspace-tabs" }: { children: ReactNode; label: string; active: string; className?:string }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = ref.current;
    if (!nav) return;
    const align = () => {
      const tab = nav.querySelector<HTMLElement>('[aria-current="page"]');
      if (!tab) return;
      const offset = tab.getBoundingClientRect().left - nav.getBoundingClientRect().left;
      nav.scrollLeft += offset - (nav.clientWidth - tab.clientWidth) / 2;
    };
    align();
    const observer = new ResizeObserver(align);
    observer.observe(nav);
    return () => observer.disconnect();
  }, [active]);
  return <nav ref={ref} className={className} aria-label={label}>{children}</nav>;
}
