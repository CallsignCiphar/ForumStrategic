"use client";

import { useEffect, useRef } from 'react';

/** Decorative article progress, calculated on the device without analytics or storage. */
export function ReadingProgress({ target }: { target: string }) {
  const line = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const content = document.getElementById(target);
    if (!content) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const {top,height} = content.getBoundingClientRect();
      const available = Math.max(1, height - window.innerHeight);
      const progress = Math.min(1, Math.max(0, -top / available));
      if (line.current) line.current.style.transform = 'scaleX(' + progress + ')';
    };
    const requestUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    const size = new ResizeObserver(requestUpdate);
    size.observe(content);
    window.addEventListener('scroll', requestUpdate, {passive: true});
    window.addEventListener('resize', requestUpdate);
    requestUpdate();
    return () => {
      size.disconnect();
      window.removeEventListener('scroll', requestUpdate);
      window.removeEventListener('resize', requestUpdate);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [target]);
  return <div className="reader-progress" aria-hidden="true"><span ref={line} /></div>;
}
