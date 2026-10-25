"use client";

import {type ImageKind} from "../../../../shared/image-rules";
import {ImageUpload} from "@psf/editor/image-upload";
import { useEffect, useState } from "react";
import { Pager } from "@/components/Pager";
import { I } from "@/components/Icons";
import { ErrorNote, Loading } from "@/components/kit";
import { api, type Media } from "@/lib/api";
import { useApi, useDebounced } from "@/lib/session";

/** Searchable media grid with drag-and-drop upload. Used by the library page and the picker. */
export function MediaGrid({ selected, onSelect, onUploaded, imageKind, initialFile }: { imageKind?:ImageKind;initialFile?:File; selected?: string | null; onSelect: (m: Media) => void; onUploaded?: (m: Media) => void }) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const query = useDebounced(q);
  const { data, error, loading, reload } = useApi<{ media: Media[]; page: number; pageCount: number; total: number; pageSize: number }>(`/cms/media?page=${page}&q=${encodeURIComponent(query)}${imageKind?"&kind="+imageKind:""}`);
  const [busy,setBusy]=useState(false),[uploadOpen,setUploadOpen]=useState(!!initialFile),[pending,setPending]=useState(false),[kind,setKind]=useState<ImageKind>(imageKind||'body');

  useEffect(()=>{if(!pending)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[pending]);
  const chooseMedia=(m:Media)=>{if(busy)return;if(pending&&!confirm('Discard the selected upload and use this library image?'))return;onSelect(m);};
  return (
    <div className="media-grid-wrap">
      <div className="media-tools">
        <input type="search" placeholder="Search by name, alt text or caption" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search media" />
        <button type="button" className="btn btn-primary" disabled={busy} onClick={()=>setUploadOpen(v=>!v)}><I.Upload /> {uploadOpen?'Hide upload':'Upload image'}</button>
      </div>
      <section className="form" hidden={!uploadOpen}><label>Image field<select disabled={busy||!!imageKind} value={kind} onChange={e=>{if(pending&&!confirm('Discard the selected upload and change image fields?'))return;setKind(e.target.value as typeof kind);setPending(false);}}><option value="body">Inline image</option><option value="card">Card image · 3:2</option><option value="cover">Cover image · 16:9</option><option value="infographic">Infographic</option><option value="gallery">Gallery image</option></select></label><ImageUpload initialFile={initialFile} key={kind} kind={kind} endpoint="/api/v1/cms/media" onBusy={setBusy} onPending={setPending} active={uploadOpen} publicUpload onUploaded={d=>{onUploaded?.(d.media);onSelect(d.media);setUploadOpen(false);reload();}}/></section>
      <div className="media-drop">
        <ErrorNote error={error}/>
        {loading && !data ? <Loading /> : data?.media.length ? (
          <ul className="media-grid" role="list">
            {data.media.map((m) => (
              <li key={m.id}>
                <button type="button" className="media-tile" aria-pressed={selected === m.id} disabled={busy} onClick={() => chooseMedia(m)} title={m.originalName}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={m.url} alt={m.alt || m.originalName} loading="lazy" />
                  {!m.alt && <span className="media-flag">No alt text</span>}
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="muted media-empty">{query ? "No images match your search. Try another term or clear the search." : "No library images yet. Choose an image field above to see its dimensions, supported formats and upload limit."}</p>}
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
    <form method="post" key={m.id} className="form media-details" onSubmit={async (e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      setErr(null); setSaved(false);
      try { const r = await api<{ media: Media }>(`/cms/media/${m.id}`, { method: "PATCH", body: {version:m.version,reason:f.get("reason"),alt: f.get("alt"), caption: f.get("caption"), credit: f.get("credit") } }); onSaved(r.media); setSaved(true); }
      catch (ex) { setErr((ex as Error).message); }
    }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={m.url} alt="" className="media-preview" />
      <p className="small muted">{m.originalName} · {m.width}×{m.height} · {Math.round(m.bytes / 1024)} KB</p>
      <ErrorNote error={err} />
      <label>Alt text <span className="small muted">— required before use in a published article</span><textarea name="alt" rows={2} defaultValue={m.alt} required minLength={3} maxLength={300} /></label>
      <label>Caption<input name="caption" defaultValue={m.caption} maxLength={500} /></label>
      <label>Credit<input name="credit" defaultValue={m.credit} required minLength={2} maxLength={200} placeholder="Photographer / agency / licence" /></label>
      <label>Reason for change<textarea name="reason" minLength={10} maxLength={1000} required/></label>
      <div className="row-gap">
        <button className="btn btn-primary" type="submit">Save details</button>
        {saved && <span className="small" style={{ color: "var(--green)" }}>Saved</span>}
        {onDeleted && <button type="button" className="btn btn-text" style={{ color: "var(--red)", marginLeft: "auto" }} onClick={async () => {
          if (!confirm("Delete this image permanently? Images used by an article can't be deleted.")) return;
          const reason=prompt("Reason for deletion (at least 10 characters)");if(!reason)return;try { await api(`/cms/media/${m.id}`, { method: "DELETE",body:{version:m.version,reason} }); onDeleted(); } catch (ex) { setErr((ex as Error).message); }
        }}><I.Trash /> Delete</button>}
      </div>
    </form>
  );
}
