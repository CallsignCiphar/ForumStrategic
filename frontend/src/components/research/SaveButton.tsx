"use client";

import { useSaved } from "./useSaved";

export function SaveButton({ slug, title, compact = false }: { slug: string; title: string; compact?: boolean }) {
  const { isSaved, toggle } = useSaved();
  const on = isSaved(slug);
  return (
    <button type="button" className={`rs-save${compact ? " compact" : ""}`} aria-pressed={on} onClick={() => toggle(slug)}
      aria-label={compact ? `${on ? "Remove from" : "Save to"} your library: ${title}` : undefined}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4V3Z" /></svg>
      {!compact && <span>{on ? "Saved" : "Save"}</span>}
    </button>
  );
}
