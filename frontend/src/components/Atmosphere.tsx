"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Pointer-only niceties: a "Read" chip that follows the cursor over story
 * images, and a gentle parallax on [data-parallax] media. Both switch off for
 * touch devices and for readers who prefer reduced motion.
 */
export function Atmosphere() {
  const chip = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;

    let x = 0, y = 0, cx = 0, cy = 0, raf = 0, visible = false;
    const el = chip.current;

    const loop = () => {
      cx += (x - cx) * 0.2;
      cy += (y - cy) * 0.2;
      if (el) el.style.transform = `translate3d(${cx}px, ${cy}px, 0) scale(${visible ? 1 : 0.4})`;
      raf = Math.abs(x - cx) + Math.abs(y - cy) > 0.3 ? requestAnimationFrame(loop) : 0;
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(loop);
    };

    const onMove = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      const target = (e.target as Element | null)?.closest?.("[data-cursor]");
      const show = Boolean(target);
      if (el && show !== visible) {
        visible = show;
        el.dataset.visible = String(show);
        if (show) el.querySelector("span")!.textContent = target!.getAttribute("data-cursor") || "Read";
      }
      kick();
    };

    // Parallax: translate media inside [data-parallax] relative to viewport position.
    const parallaxEls = Array.from(document.querySelectorAll<HTMLElement>("[data-parallax]"));
    let pFrame = 0;
    const parallax = () => {
      pFrame = 0;
      const vh = window.innerHeight;
      for (const p of parallaxEls) {
        const r = p.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) continue;
        const progress = (r.top + r.height / 2 - vh / 2) / vh; // -1..1 around centre
        p.style.setProperty("--parallax", `${(progress * -36).toFixed(1)}px`);
      }
    };
    const onScroll = () => {
      if (!pFrame) pFrame = requestAnimationFrame(parallax);
    };

    if (finePointer) window.addEventListener("pointermove", onMove, { passive: true });
    if (parallaxEls.length) {
      parallax();
      window.addEventListener("scroll", onScroll, { passive: true });
    }
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
      cancelAnimationFrame(pFrame);
    };
  }, [pathname]);

  return (
    <div ref={chip} className="cursor-chip" data-visible="false" aria-hidden="true">
      <span>Read</span>
    </div>
  );
}
