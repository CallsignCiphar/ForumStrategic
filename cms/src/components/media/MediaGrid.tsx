"use client";

import { useRef, useState } from "react";
import { Pager } from "@/components/Pager";
import { I } from "@/components/Icons";
import { ErrorNote, Loading } from "@/components/kit";
import { api, type Media, uploadImage } from "@/lib/api";
import { useApi, useDebounced } from "@/lib/session";

/** Searchable media grid with drag-and-drop upload. Used by the library page and the picker. */
export function MediaGrid({ selected, onSelect, onUploaded }: { selected?: string | null; onSelect: (m: Media) => void; onUploaded?: (m: Media) => void }) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const query = useDebounced(q);
  const { data, error, loading, reload } = useApi<{ media: Media[]; page: number; pageCount: number; total: number; pageSize: number }>(`/cms/media?page=${page}&q=${encodeURIComponent(query)}`);
  const [busy, setBusy] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const upload = async (files: FileList | File[]) => {
    setErr(null);
    for (const f of Array.from(files)) {
      setBusy((n) => n + 1);
      try { const m = await uploadImage(f); onUploaded?.(m); onSelect(m); }
      catch (e) { setErr(`${f.name}: ${(e as Error).message}`); }
      setBusy((n) => n - 1);
    }
    reload();
  };

  return (
    <div className="media-grid-wrap">
      <div className="media-tools">
        <input type="search" placeholder="Search by name, alt text or caption" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search media" />
        <button type="button" className="btn btn-primary" onClick={() => input.current?.click()}><I.Upload /> Upload images</button>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={(e) => e.target.files && upload(e.target.files)} />
      </div>
      <div className={`media-drop ${drag ? "on" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); if (e.dataTransfer.files.length) upload(e.dataTransfer.files); }}>
        {busy > 0 && <p className="small"><span className="spinner" style={{ width: 14, height: 14 }} /> Uploading {busy}…</p>}
        <ErrorNote error={err ?? error} />
        {loading && !data ? <Loading /> : data?.media.length ? (
          <ul className="media-grid" role="list">
            {data.media.map((m) => (
              <li key={m.id}>
                <button type="button" className="media-tile" aria-pressed={selected === m.id} onClick={() => onSelect(m)} title={m.originalName}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={m.url} alt={m.alt || m.originalName} loading="lazy" />
                  {!m.alt && <span className="media-flag">No alt text</span>}
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="muted media-empty">{query ? "No images match your search. Try another term or clear the search." : "No CMS uploads yet. Upload JPEG, PNG, WebP or GIF images up to 10 MB. Location and camera data are removed automatically."}</p>}
      </div>
      {data && <Pager {...data} busy={loading} onPage={setPage} />}
    </div>
  );
}

/** Editable metadata for one image. */
export function MediaDetails({ m, onSaved, onDeleted }: { m: Media; onSaved: (m: Media) => void; onDeleted?: () => void }) {
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  return (
    <form key={m.id} className="form media-details" onSubmit={async (e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      setErr(null); setSaved(false);
      try { const r = await api<{ media: Media }>(`/cms/media/${m.id}`, { method: "PATCH", body: { alt: f.get("alt"), caption: f.get("caption"), credit: f.get("credit") } }); onSaved(r.media); setSaved(true); }
      catch (ex) { setErr((ex as Error).message); }
    }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={m.url} alt="" className="media-preview" />
      <p className="small muted">{m.originalName} · {m.width}×{m.height} · {Math.round(m.bytes / 1024)} KB</p>
      <ErrorNote error={err} />
      <label>Alt text <span className="small muted">— required before use in a published article</span><textarea name="alt" rows={2} defaultValue={m.alt} maxLength={300} /></label>
      <label>Caption<input name="caption" defaultValue={m.caption} maxLength={500} /></label>
      <label>Credit<input name="credit" defaultValue={m.credit} maxLength={200} placeholder="Photographer / agency / licence" /></label>
      <div className="row-gap">
        <button className="btn btn-primary" type="submit">Save details</button>
        {saved && <span className="small" style={{ color: "var(--green)" }}>Saved</span>}
        {onDeleted && <button type="button" className="btn btn-text" style={{ color: "var(--red)", marginLeft: "auto" }} onClick={async () => {
          if (!confirm("Delete this image permanently? Images used by an article can't be deleted.")) return;
          try { await api(`/cms/media/${m.id}`, { method: "DELETE" }); onDeleted(); } catch (ex) { setErr((ex as Error).message); }
        }}><I.Trash /> Delete</button>}
      </div>
    </form>
  );
}
