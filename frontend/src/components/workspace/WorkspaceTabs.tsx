"use client";
import { useEffect, useRef, type ReactNode, type RefObject } from "react";

/** Keep the active tab visible on narrow screens without moving the page vertically. */
export function WorkspaceTabs({ children, label, active, className="workspace-tabs" }: { children: ReactNode; label: string; active: string; className?:string }) {
  const ref = useRef<HTMLElement>(null);
  useActiveTabVisibility(ref,active);
  return <nav ref={ref} className={className} aria-label={label}>{children}</nav>;
}

/** Shared by route tabs and in-page tab panels; resizing must retain the selected control. */
export function useActiveTabVisibility(ref:RefObject<HTMLElement|null>,active:string,selector='[aria-current="page"]'){
  useEffect(() => {
    const nav = ref.current;
    if (!nav) return;
    const align = () => {
      const tab = nav.querySelector<HTMLElement>(selector);
      if (!tab) return;
      const offset = tab.getBoundingClientRect().left - nav.getBoundingClientRect().left;
      nav.scrollLeft += offset - (nav.clientWidth - tab.clientWidth) / 2;
    };
    align();
    const observer = new ResizeObserver(align);
    observer.observe(nav);
    return () => observer.disconnect();
  }, [active,ref,selector]);
}
