"use client";

import { useEffect, useRef, useState } from "react";
import { cite, type Citable, CITE_STYLES, type CiteStyle } from "@/lib/research";

/** Cite in five styles — inline panel on paper pages, popover on lists. */
export function CitePanel({ c }: { c: Citable }) {
  const [style, setStyle] = useState<CiteStyle>("APA");
  const [copied, setCopied] = useState(false);
  const text = cite(c, style);
  return (
    <div className="rs-cite">
      <div className="rs-cite-tabs" role="tablist" aria-label="Citation style">
        {CITE_STYLES.map((s) => <button key={s} type="button" role="tab" aria-selected={s === style} onClick={() => { setStyle(s); setCopied(false); }}>{s}</button>)}
      </div>
      <pre className="rs-cite-text" tabIndex={0}>{text}</pre>
      <div className="rs-cite-actions">
        <button type="button" className="btn btn-primary btn-sm" onClick={async () => { await navigator.clipboard.writeText(text).catch(() => undefined); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>
          <span aria-live="polite">{copied ? "Copied ✓" : "Copy citation"}</span>
        </button>
        {(style === "BibTeX" || style === "RIS") && (
          <button type="button" className="btn btn-outline btn-sm" onClick={() => download(`${c.doi.split("/").pop()}.${style === "RIS" ? "ris" : "bib"}`, text)}>Download .{style === "RIS" ? "ris" : "bib"}</button>
        )}
      </div>
    </div>
  );
}

export function CiteButton({ c }: { c: Citable }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <div className="rs-cite-pop" ref={ref}>
      <button type="button" className="rs-chip-btn" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M7 7h4v4c0 3-2 5-4 6M15 7h4v4c0 3-2 5-4 6" /></svg>Cite
      </button>
      {open && <div className="rs-cite-popover" role="dialog" aria-label="Cite this paper"><CitePanel c={c} /></div>}
    </div>
  );
}

export function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
