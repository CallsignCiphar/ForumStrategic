"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Soft scroll-reveal for elements marked [data-reveal]. Content is fully
 * visible without JavaScript; anything already on screen is never hidden,
 * and reduced-motion users get no movement at all.
 */
export function Reveal() {
  const pathname = usePathname();
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]:not(.is-visible)"));
    const vh = window.innerHeight;
    for (const el of els) {
      if (el.getBoundingClientRect().top < vh * 0.95) el.classList.add("is-visible");
      el.querySelectorAll<HTMLElement>("[data-reveal-item]").forEach((child, i) => child.style.setProperty("--reveal-i", String(i)));
    }
    document.documentElement.classList.add("reveal-ready");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("is-visible");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    els.filter((el) => !el.classList.contains("is-visible")).forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [pathname]);
  return null;
}
