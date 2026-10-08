"use client";

import { useMemo, useState } from "react";
import { ErrorNote } from "@/components/kit";
import { SITE_URL, SUBMISSION_TYPES, TOPICS } from "@/lib/api";

export type Draft = { type: string; title: string; abstract: string; areaTopic: string; areaSub: string | null; keywords: string[]; body: string; coverNote?: string };

/** Manuscript editor shared by “new” and “edit/revise”. Plain paragraphs (blank line between) — safe by design. */
export function SubmissionForm({ initial, submitLabel, onSave, error, busy, lockMeta, declaration }: {
  initial: Draft; submitLabel: string; onSave: (d: Draft, intent: "save" | "submit") => void; error: string | null; busy: boolean; lockMeta?: boolean;
  /** Show the author declaration; the browser won't submit until it is ticked ("Save draft" still works). */
  declaration?: boolean;
}) {
  const [d, setD] = useState<Draft>(initial);
  const topic = TOPICS.find((t) => t.slug === d.areaTopic);
  const words = useMemo(() => d.body.trim().split(/\s+/).filter(Boolean).length, [d.body]);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); onSave(d, "submit"); }}>
      <ErrorNote error={error} />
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
        <textarea rows={5} value={d.abstract} onChange={(e) => set("abstract", e.target.value)} maxLength={2500} />
      </label>
      <label>Keywords (comma-separated, up to 8)
        <input value={d.keywords.join(", ")} onChange={(e) => set("keywords", e.target.value.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 8))} />
      </label>
      <label>Manuscript <span className="small muted">— leave a blank line between paragraphs. Remove your name and self-identifying references for blind review.</span>
        <textarea className="editor-area" rows={18} value={d.body} onChange={(e) => set("body", e.target.value)} maxLength={120000} />
      </label>
      <p className="wordcount">{words.toLocaleString()} words{topic ? ` · ${topic.name}` : ""}</p>
      <label>Note to the editors (optional)<textarea rows={3} value={d.coverNote ?? ""} onChange={(e) => set("coverNote", e.target.value)} maxLength={3000} /></label>
      {declaration && <Declaration />}
      <div className="row-gap">
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => onSave(d, "save")}>Save draft</button>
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
