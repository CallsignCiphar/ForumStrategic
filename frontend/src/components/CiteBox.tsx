"use client";

import { useState } from "react";

const STYLES = ["APA", "Chicago", "BibTeX"] as const;

export function CiteBox({ title, authors, year, doi, url }: { title: string; authors: string[]; year: string; doi: string; url: string }) {
  const [style, setStyle] = useState<(typeof STYLES)[number]>("APA");
  const [copied, setCopied] = useState(false);
  const last = (n: string) => n.replace(/^(Dr\.|Prof\.)\s+/, "").split(" ").slice(-1)[0];
  const text =
    style === "APA"
      ? `${authors.map((a) => last(a)).join(", ")} (${year}). ${title}. PSF Research. https://doi.org/${doi}`
      : style === "Chicago"
        ? `${authors.join(", ")}. "${title}." PSF Research (${year}). https://doi.org/${doi}.`
        : `@article{psf${year}${last(authors[0]).toLowerCase()},\n  title={${title}},\n  author={${authors.join(" and ")}},\n  journal={PSF Research},\n  year={${year}},\n  doi={${doi}},\n  url={${url}}\n}`;
  return (
    <section className="cite-box" aria-labelledby="cite-h">
      <h2 id="cite-h">Cite this</h2>
      <div className="cite-tabs" role="tablist" aria-label="Citation style">
        {STYLES.map((s) => (
          <button key={s} type="button" role="tab" aria-selected={s === style} onClick={() => setStyle(s)}>{s}</button>
        ))}
      </div>
      <pre className="cite-text">{text}</pre>
      <button
        type="button"
        className="share-btn"
        onClick={async () => {
          await navigator.clipboard.writeText(text).catch(() => undefined);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      >
        <span aria-live="polite">{copied ? "Copied" : "Copy citation"}</span>
      </button>
    </section>
  );
}
