"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ErrorNote } from "@/components/kit";
import { SITE_URL, SUBMISSION_TYPES, TOPICS } from "@/lib/api";

export type Draft = { type: string; title: string; abstract: string; areaTopic: string; areaSub: string | null; keywords: string[]; body: string; coverNote?: string };

/** Manuscript editor shared by “new” and “edit/revise”. Plain paragraphs (blank line between) — safe by design. */
export function SubmissionForm({ initial, submitLabel, onSave, error, busy, lockMeta, declaration }: {
  initial: Draft; submitLabel: string; onSave: (d: Draft, intent: "save" | "submit") => Promise<boolean>; error: string | null; busy: boolean; lockMeta?: boolean;
  /** Show the author declaration; the browser won't submit until it is ticked ("Save draft" still works). */
  declaration?: boolean;
}) {
  const [d, setD] = useState<Draft>(initial);
  const [keywords, setKeywords] = useState(initial.keywords.join(", "));
  const [localError, setLocalError] = useState<string | null>(null);
  const saved = useRef(JSON.stringify(initial));
  const dirty = useRef(false);
  const current = { ...d, keywords: keywords.split(",").map((s) => s.trim()).filter(Boolean) };
  dirty.current = JSON.stringify(current) !== saved.current;
  const abstractWords = d.abstract.trim().split(/\s+/).filter(Boolean).length;
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty.current) e.preventDefault(); };
    const leave = (e: MouseEvent) => {
      const link = (e.target as HTMLElement).closest?.("a[href]") as HTMLAnchorElement | null;
      if (dirty.current && link && link.target !== "_blank" && !link.getAttribute("href")?.startsWith("#") && !confirm("Your manuscript has unsaved changes. Leave without saving?")) { e.preventDefault(); e.stopPropagation(); }
    };
    addEventListener("beforeunload", warn); document.addEventListener("click", leave, true);
    return () => { removeEventListener("beforeunload", warn); document.removeEventListener("click", leave, true); };
  }, []);
  const save = async (intent: "save" | "submit") => {
    if (busy) return;
    if (d.title.trim().length < 8) { setLocalError("Add a title of at least 8 characters before saving."); return; }
    if (abstractWords > 250) { setLocalError("Shorten the abstract to 250 words or fewer."); return; }
    if (current.keywords.length > 8 || current.keywords.some((k) => k.length < 2 || k.length > 40)) { setLocalError("Use up to 8 keywords, each between 2 and 40 characters."); return; }
    setLocalError(null);
    if (await onSave(current, intent)) { saved.current = JSON.stringify(current); dirty.current = false; }
  };
  const topic = TOPICS.find((t) => t.slug === d.areaTopic);
  const words = useMemo(() => d.body.trim().split(/\s+/).filter(Boolean).length, [d.body]);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); void save("submit"); }}>
      <ErrorNote error={localError ?? error} />
      <p className="small muted" role="status">{busy ? "Saving your work…" : "Save your draft before leaving this page."}</p>
      <div className="grid-2">
        <label>Type
          <select value={d.type} onChange={(e) => set("type", e.target.value)} disabled={lockMeta}>{SUBMISSION_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
        </label>
        <label>Research area
          <select value={`${d.areaTopic}|${d.areaSub ?? ""}`} onChange={(e) => { const [t, s] = e.target.value.split("|"); setD((x) => ({ ...x, areaTopic: t, areaSub: s || null })); }}>
            {TOPICS.map((t) => (
              <optgroup key={t.slug} label={t.name}>
                {t.subs.map(([s, n]) => <option key={s} value={`${t.slug}|${s}`}>{t.name} · {n}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
      </div>
      <label>Title<input value={d.title} onChange={(e) => set("title", e.target.value)} maxLength={220} required /></label>
      <label>Abstract <span className="small muted">— up to 250 words; reviewers see this first</span>
        <textarea rows={5} value={d.abstract} onChange={(e) => set("abstract", e.target.value)} maxLength={2500} aria-describedby="abstract-count" aria-invalid={abstractWords > 250} />
        <span id="abstract-count" className={abstractWords > 250 ? "field-error" : "small muted"}>{abstractWords} / 250 words</span>
      </label>
      <label>Keywords (comma-separated, up to 8)
        <input value={keywords} onChange={(e) => setKeywords(e.target.value)} />
      </label>
      <label>Manuscript <span className="small muted">— leave a blank line between paragraphs. Remove your name and self-identifying references for blind review.</span>
        <textarea className="editor-area" rows={18} value={d.body} onChange={(e) => set("body", e.target.value)} maxLength={120000} />
      </label>
      <p className="wordcount">{words.toLocaleString()} words{topic ? ` · ${topic.name}` : ""}</p>
      <label>Note to the editors (optional)<textarea rows={3} value={d.coverNote ?? ""} onChange={(e) => set("coverNote", e.target.value)} maxLength={3000} /></label>
      {declaration && <Declaration />}
      <div className="row-gap">
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => { void save("save"); }}>Save draft</button>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Working…" : submitLabel}</button>
      </div>
    </form>
  );
}

/** The author declaration recorded with every submission (backend: submissions.declaration_accepted_at). */
export function Declaration({ checked, onChange }: { checked?: boolean; onChange?: (v: boolean) => void }) {
  return (
    <label className="check declaration">
      <input type="checkbox" name="declaration" required checked={checked} onChange={onChange && ((e) => onChange(e.target.checked))} />
      <span>
        I confirm this is my original work (or I have permission for everything I use), that sources are credited, that I have declared any conflicts of
        interest and any substantial use of AI tools, and that I accept the{" "}
        <a href={`${SITE_URL}/contributor-agreement`} target="_blank" rel="noopener">Contributor Agreement</a>.
      </span>
    </label>
  );
}
