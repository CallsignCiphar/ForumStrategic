"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

export function BackToTop() {
  const pathname = usePathname();
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (pathname === "/") return;
    let frame = 0;
    const footer = document.querySelector("[data-public-footer]");
    const footerRect = footer?.getBoundingClientRect();
    let footerVisible = !!footerRect && footerRect.top < window.innerHeight && footerRect.bottom > 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        setShow(window.scrollY > window.innerHeight * 1.5 && !footerVisible);
        frame = 0;
      });
    };
    const observer = new IntersectionObserver(([entry]) => {
      footerVisible = entry.isIntersecting;
      onScroll();
    });
    if (footer) observer.observe(footer);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      observer.disconnect(); window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll); cancelAnimationFrame(frame);
    };
  }, [pathname]);
  if (pathname === "/") return null;
  return (
    <button
      type="button"
      className="back-to-top"
      data-show={show}
      inert={!show}
      onClick={() => {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
        document.getElementById("main")?.focus({ preventScroll: true });
      }}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 19V5M6 11l6-6 6 6" />
      </svg>
      <span className="sr-only">Back to top</span>
    </button>
  );
}
