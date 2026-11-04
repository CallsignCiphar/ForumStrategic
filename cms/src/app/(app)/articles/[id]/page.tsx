"use client";

import type { JSONContent } from "@tiptap/react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { BlockView } from "@/components/editor/BlockView";
import type {ImagePicker} from "@psf/editor";
import { Modal, RichEditor } from "@/components/editor/RichEditor";
import { I } from "@/components/Icons";
import { ErrorNote, Loading } from "@/components/kit";
import { MediaPicker } from "@/components/media/MediaPicker";
import { useToast } from "@/components/Toast";
import { api, ApiError, fmtDateTime, type Media, SITE_URL, TOPICS } from "@/lib/api";
import { flushChanges, localDateTime } from "@/lib/save-queue";
import { useSession } from "@/lib/session";

type Post = {
  id: string; slug: string; source: string; status: string; title: string; summary: string; format: string; topic: string; subtopic: string | null;
  tags: string[]; byline: string | null; doc: JSONContent | null; seoTitle: string | null; seoDescription: string | null; featuredMediaId: string | null;
  scheduledAt: string | null; publishedAt: string | null; version: number; unpublishedChanges: boolean; bodyEditable: boolean;
  corrections: { at: string; kind: string; text: string }[];
};
type Editable = Pick<Post, "title" | "summary" | "format" | "topic" | "subtopic" | "tags" | "byline" | "seoTitle" | "seoDescription" | "featuredMediaId" | "slug"> & { doc?: JSONContent };
type SaveState = "saved" | "dirty" | "saving" | "error" | "conflict";
const STATUS: Record<string, [string, string]> = { draft: ["Draft", "grey"], scheduled: ["Scheduled", "violet"], published: ["Published", "green"], under_review: ["Hidden by moderation", "amber"], archived: ["Archived", "grey"], deleted: ["Deleted", "red"] };

export default function ArticleEditor() {
  const id = String(useParams().id);
  const { can } = useSession();
  const toast = useToast();
  const [post, setPost] = useState<Post | null>(null);
  const [featured, setFeatured] = useState<Media | null>(null);
  const [formats,setFormats]=useState<string[]>([]);
  useEffect(()=>{let active=true;api<{contentLabels?:{name:string}[]}>("/taxonomy").then(data=>{if(active)setFormats((data.contentLabels||[]).map(label=>label.name));}).catch(error=>{if(active)setErr((error as Error).message);});return()=>{active=false;};},[]);
  const [err, setErr] = useState<string | null>(null);
  const [state, setState] = useState<SaveState>("saved");
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [pickerOptions,setPickerOptions]=useState<Parameters<ImagePicker>[0]>();
  const [picker, setPicker] = useState<null | ((m: Media | null) => void)>(null);
  const { others, since } = usePresence(id);
  const [takeover, setTakeover] = useState(false);
  // Whoever opened it first keeps editing; later arrivals start read-only (the version check still guards every save).
  const earlier = since ? others.filter((o) => new Date(o.since) < new Date(since)) : [];
  const locked = earlier.length > 0 && !takeover;
  const pending = useRef<Partial<Editable>>({});
  const version = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inflight = useRef<Promise<void> | null>(null);
  const blocked = useRef<Error | null>(null);
  const [publishing, setPublishing] = useState(false);

  const load = useCallback(async () => {
    const r = await api<{ post: Post; featured: Media | null }>(`/cms/posts/${id}`);
    setPost(r.post); setFeatured(r.featured); version.current = r.post.version; setState("saved");
  }, [id]);
  useEffect(() => { load().catch((e) => setErr((e as Error).message)); }, [load]);

  /** Send queued changes; one request at a time, carrying the version we last saw. */
  const flush = useCallback(async () => {
    try {
      await flushChanges<Editable>({ pending, inflight, blocked }, async (patch) => {
        setState("saving");
        const r = await api<{ post: Post }>(`/cms/posts/${id}`, { method: "PATCH", body: { version: version.current, ...patch } });
        version.current = r.post.version;
        setPost((p) => p ? { ...p, version: r.post.version, unpublishedChanges: r.post.unpublishedChanges, slug: r.post.slug } : p);
      });
      setState("saved"); setErr(null);
    } catch (error) {
      setState(blocked.current ? "conflict" : "error");
      setErr((error as Error).message);
      throw error;
    }
  }, [id]);

  const change = useCallback((patch: Partial<Editable>) => {
    setPost((p) => (p ? { ...p, ...patch } as Post : p));
    pending.current = { ...pending.current, ...patch };
    setState(blocked.current ? "conflict" : "dirty");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void flush().catch(() => undefined); }, 1200);
  }, [flush]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (Object.keys(pending.current).length || inflight.current) { e.preventDefault(); } };
    addEventListener("beforeunload", warn);
    const leave = (e: MouseEvent) => {
      const link = (e.target as HTMLElement).closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target === "_blank" || link.href === location.href || link.getAttribute("href")?.startsWith("#")) return;
      if ((Object.keys(pending.current).length || inflight.current) && !confirm("Some changes are not saved. Leave this article?")) { e.preventDefault(); e.stopPropagation(); }
    };
    document.addEventListener("click", leave, true);
    return () => { removeEventListener("beforeunload", warn); document.removeEventListener("click", leave, true); if (timer.current) clearTimeout(timer.current); };
  }, []);

  const pickImage = useCallback((options?:Parameters<ImagePicker>[0]) => {setPickerOptions(options);return new Promise<Media | null>((resolve) => setPicker(() => (m: Media | null) => { setPicker(null);setPickerOptions(undefined); resolve(m); }));}, []);

  if (err && !post) return <ErrorNote error={err} />;
  if (!post) return <Loading />;
  const [label, tone] = STATUS[post.status] ?? [post.status, "grey"];
  const topic = TOPICS.find((t) => t.slug === post.topic);

  return (
    <div className="editor-page">
      <div className="editor-head">
        <Link href="/articles" className="back-link"><I.Back /> Articles</Link>
        <div className="editor-status">
          <span className={`badge tone-${tone}`}>{label}</span>
          {post.unpublishedChanges && <span className="badge tone-amber">Unpublished changes</span>}
          <SaveIndicator state={state} onRetry={() => { void flush().catch(() => undefined); }} />
        </div>
        <div className="seg" role="tablist" aria-label="View">
          <button role="tab" aria-selected={tab === "write"} onClick={() => setTab("write")}>Write</button>
          <button role="tab" aria-selected={tab === "preview"} onClick={async () => { try { await flush(); setTab("preview"); } catch { /* The save error stays visible. */ } }}><I.Eye /> Preview</button>
        </div>
      </div>
      {others.length > 0 && (
        <div className={`presence-banner ${locked ? "is-locked" : ""}`} role="status">
          <span className="presence-avatars" aria-hidden="true">{others.map((o) => <span key={o.userId} title={o.name}>{o.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>)}</span>
          <span>
            {earlier.length > 0 ? <>
              <strong>{earlier.map((o) => o.name).join(", ")}</strong> {earlier.length === 1 ? "is" : "are"} already editing this article (since {fmtDateTime(earlier[0].since)}).{" "}
              {locked ? "It's open read-only so you don't overwrite each other's work. It unlocks automatically when they leave." : "You chose to edit anyway — coordinate before saving; if they save first, your next save will be refused and you'll need to reload."}
            </> : <>
              <strong>{others.map((o) => o.name).join(", ")}</strong> also opened this article and can see that you're editing it. Their copy is read-only unless they choose “Edit anyway”.
            </>}
          </span>
          {locked && <button className="btn btn-ghost btn-sm" onClick={() => setTakeover(true)}>Edit anyway</button>}
        </div>
      )}
      {state === "conflict" && <p className="alert alert-error">Someone else saved this article while you were editing. Your unsaved changes remain in this window. <button className="btn btn-text" onClick={() => location.reload()}>Reload to see their version</button> <button className="btn btn-text" onClick={() => { const url = URL.createObjectURL(new Blob([JSON.stringify(post, null, 2)], { type: "application/json" })); const link = document.createElement("a"); link.href = url; link.download = "psf-unsaved-draft.json"; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }}>Download your draft</button> before reloading.</p>}
      {err && state !== "conflict" && <ErrorNote error={err} />}

      <fieldset className="editor-grid" disabled={locked || publishing}>
        <div className="editor-main">
          <textarea className="title-input" value={post.title} rows={1} maxLength={220} placeholder="Headline" aria-label="Headline"
            onChange={(e) => change({ title: e.target.value.replace(/\n/g, " ") })} />
          <textarea className="dek-input" value={post.summary} rows={2} maxLength={600} placeholder="Summary — one or two sentences shown under the headline, on cards and in search" aria-label="Summary"
            onChange={(e) => change({ summary: e.target.value })} />
          <p className={`counter ${post.summary.length < 40 ? "warn" : ""}`}>{post.summary.length}/600 {post.summary.length < 40 && "· at least 40 characters to publish"}</p>
          {tab === "preview" ? <Preview id={id} title={post.title} summary={post.summary} featured={featured} /> : post.bodyEditable ? (
            <RichEditor content={post.doc ?? { type: "doc", content: [{ type: "paragraph" }] }} onChange={(doc) => change({ doc })} pickImage={pickImage} readOnly={locked || publishing} />
          ) : (
            <div className="readonly-body">
              <p className="alert alert-info">{post.source === "archive"
                ? "This is a PakStrategic archive article. Its text is kept exactly as originally published (Editorial Policy), so the body can't be edited. You can change the headline, summary, section, image and SEO, and add a correction note."
                : "This article was published from the submissions pipeline. Its body is edited through a revision in the Portal; you can change its details here."}</p>
              <Preview id={id} title="" summary="" featured={null} bodyOnly />
            </div>
          )}
        </div>

        <aside className="editor-side">
          <PublishPanel post={post} canPublish={can("posts.publish")} flush={flush} onBusy={setPublishing} version={version} onDone={async (msg) => { await load(); toast(msg); }} onError={setErr} />

          <section className="side-card">
            <h3>Details</h3>
            <label>Format<select value={post.format} onChange={(e) => change({ format: e.target.value })}>{[...new Set([...formats,post.format])].map(f=><option key={f}>{f}</option>)}</select></label>
            <label>Section<select value={`${post.topic}|${post.subtopic ?? ""}`} onChange={(e) => { const [t, s] = e.target.value.split("|"); change({ topic: t, subtopic: s || null }); }}>
              {TOPICS.map((t) => <optgroup key={t.slug} label={t.name}><option value={`${t.slug}|`}>{t.name}</option>{t.subs.map(([s, n]) => <option key={s} value={`${t.slug}|${s}`}>{t.name} · {n}</option>)}</optgroup>)}
            </select></label>
            <label>Byline<input value={post.byline ?? ""} maxLength={120} onChange={(e) => change({ byline: e.target.value || null })} placeholder="Author name or PSF Desk" /></label>
            <label>Tags <span className="small muted">— comma-separated</span><TagInput value={post.tags} onChange={(tags) => change({ tags })} /></label>
            {topic && <p className="small muted">Appears in {topic.name}{post.subtopic ? ` › ${topic.subs.find(([s]) => s === post.subtopic)?.[1]}` : ""}.</p>}
          </section>

          <section className="side-card">
            <h3>Featured image</h3>
            {featured ? <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={featured.url} alt={featured.alt} className="feat-thumb" />
              {!featured.alt && <p className="small" style={{ color: "var(--red)" }}>This image has no alt text yet — add it in the media library.</p>}
              <div className="row-gap"><button className="btn btn-ghost btn-sm" onClick={async () => { const m = await pickImage({kind:"body"}); if (m) { setFeatured(m); change({ featuredMediaId: m.id }); } }}>Change</button>
                <button className="btn btn-text btn-sm" onClick={() => { setFeatured(null); change({ featuredMediaId: null }); }}>Remove</button></div>
            </> : <button className="btn btn-ghost btn-block" onClick={async () => { const m = await pickImage({kind:"body"}); if (m) { setFeatured(m); change({ featuredMediaId: m.id }); } }}><I.Image /> Choose image</button>}
          </section>

          <SeoPanel post={post} change={change} />
          <Revisions id={id} version={version} beforeChange={flush} onRestored={async () => { await load(); toast("Revision restored", "Publish to make it live."); }} />
          {post.status === "published" && <Corrections post={post} version={version} beforeChange={flush} onAdded={async () => { await load(); toast("Correction published"); }} />}
        </aside>
      </fieldset>
      {picker && <MediaPicker kind={pickerOptions?.kind} initialFile={pickerOptions?.file} onPick={(m) => picker(m)} onClose={() => picker(null)} />}
    </div>
  );
}

function SaveIndicator({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  const text = { saved: "All changes saved", dirty: "Unsaved changes…", saving: "Saving…", error: "Couldn't save", conflict: "Edit conflict" }[state];
  return <span className={`save-ind s-${state}`} aria-live="polite">{text}{state === "error" && <button className="btn btn-text btn-sm" onClick={onRetry}>Retry</button>}</span>;
}

function PublishPanel({ post, canPublish, flush, onBusy, version, onDone, onError }: { post: Post; canPublish: boolean; flush: () => Promise<void>; onBusy: (busy: boolean) => void; version: React.RefObject<number>; onDone: (msg: string) => Promise<void>; onError: (e: string | null) => void }) {
  const [busy, setBusy] = useState(false);
  const [when, setWhen] = useState("");
  const [sched, setSched] = useState(false);
  const run = async (path: string, body: object, msg: string) => {
    setBusy(true); onBusy(true); onError(null);
    try { await flush(); await api(`/cms/posts/${post.id}/${path}`, { body: { version: version.current, ...body } }); await onDone(msg); setSched(false); }
    catch (e) { onError((e as Error).message); }
    setBusy(false); onBusy(false);
  };
  const live = post.status === "published";
  return (
    <section className="side-card publish-card">
      <h3>Publishing</h3>
      {post.status === "scheduled" && <p className="small">Scheduled for <strong>{fmtDateTime(post.scheduledAt)}</strong>.</p>}
      {live && <p className="small">Live since {fmtDateTime(post.publishedAt)} · <a href={`${SITE_URL}/articles/${post.slug}`} target="_blank" rel="noopener">view on site <I.External size={12} /></a></p>}
      {live && post.unpublishedChanges && <p className="small" style={{ color: "var(--amber)" }}>Your edits are saved but not live yet.</p>}
      {!canPublish ? <p className="small muted">Your role can edit but not publish. An editor with publishing rights will publish it.</p> : <>
        {(["draft", "scheduled"].includes(post.status) || (live && post.unpublishedChanges)) && (
          <button className="btn btn-primary btn-block" disabled={busy} onClick={() => run("publish", {}, live ? "Changes are live" : "Published")}>{busy ? "Working…" : live ? "Publish changes" : "Publish now"}</button>
        )}
        {post.status !== "published" && post.source !== "archive" && (sched ? (
          <div className="sched"><p className="small muted">Time zone: {Intl.DateTimeFormat().resolvedOptions().timeZone}</p>
            <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} min={localDateTime(new Date(Date.now() + 120_000))} aria-label="Publish at" />
            <button className="btn btn-ghost btn-sm" disabled={!when || busy || !Number.isFinite(new Date(when).getTime()) || new Date(when).getTime() < Date.now() + 60_000} onClick={() => run("publish", { at: new Date(when).toISOString() }, "Scheduled")}>Schedule</button>
          </div>
        ) : <button className="btn btn-ghost btn-block" onClick={() => setSched(true)}>Schedule…</button>)}
        {["published", "scheduled"].includes(post.status) && post.source !== "archive" && (
          <button className="btn btn-text btn-block" disabled={busy} onClick={() => confirm("Take this article off the site and back to draft?") && run("unpublish", {}, "Unpublished")}>Unpublish</button>
        )}
        {["under_review", "deleted", "archived"].includes(post.status) && <p className="small muted">Hidden, archived or deleted articles are restored by moderators in the Portal.</p>}
      </>}
    </section>
  );
}

function SeoPanel({ post, change }: { post: Post; change: (p: Partial<Editable>) => void }) {
  const title = post.seoTitle || post.title;
  const desc = post.seoDescription || post.summary;
  const draftSlug = post.status !== "published" && post.source !== "archive";
  return (
    <section className="side-card">
      <h3>Search & sharing</h3>
      <div className="serp" aria-label="Search result preview">
        <span className="serp-url">forumstrategic.com › articles › {post.slug.replace(/^draft-/, "")}</span>
        <span className="serp-title">{title.length > 60 ? title.slice(0, 60) + "…" : title} | Pakistan Strategic Forum</span>
        <span className="serp-desc">{desc.length > 160 ? desc.slice(0, 160) + "…" : desc || "Add a summary."}</span>
      </div>
      <label>SEO title <span className={`small ${(post.seoTitle ?? "").length > 60 ? "warn-text" : "muted"}`}>{(post.seoTitle ?? "").length}/70</span>
        <input value={post.seoTitle ?? ""} maxLength={70} placeholder="Defaults to the headline" onChange={(e) => change({ seoTitle: e.target.value || null })} /></label>
      <label>Meta description <span className={`small ${(post.seoDescription ?? "").length > 160 ? "warn-text" : "muted"}`}>{(post.seoDescription ?? "").length}/170</span>
        <textarea rows={3} value={post.seoDescription ?? ""} maxLength={170} placeholder="Defaults to the summary" onChange={(e) => change({ seoDescription: e.target.value || null })} /></label>
      <label>Web address
        <input value={post.slug} disabled={!draftSlug} onChange={(e) => change({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") })} />
        <span className="small muted">{draftSlug ? "Set from the headline when first published if left as draft-…; can't change after publication." : "Fixed after publication so links never break."}</span>
      </label>
    </section>
  );
}

function TagInput({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState(value.join(", "));
  useEffect(() => setText(value.join(", ")), [value]);
  return <input value={text} onChange={(e) => setText(e.target.value)} onBlur={() => onChange(text.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 12))} />;
}

function Revisions({ id, version, beforeChange, onRestored }: { id: string; version: React.RefObject<number>; beforeChange: () => Promise<void>; onRestored: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<{ id: string; reason: string; title: string; createdAt: string; by: string | null }[] | null>(null);
  return (
    <section className="side-card">
      <h3><button className="disclosure" aria-expanded={open} onClick={async () => { setOpen(!open); if (!rows) setRows((await api<{ revisions: typeof rows }>(`/cms/posts/${id}/revisions`)).revisions); }}><I.History /> Revision history</button></h3>
      {open && (!rows ? <Loading /> : rows.length ? (
        <ul className="rev-list" role="list">{rows.map((r) => (
          <li key={r.id}><span><strong>{r.reason}</strong> · {fmtDateTime(r.createdAt)}{r.by ? ` · ${r.by}` : ""}</span>
            <button className="btn btn-text btn-sm" onClick={async () => { if (confirm("Replace the current draft with this revision? The current text is kept as a revision too.")) { try { await beforeChange(); await api(`/cms/posts/${id}/revisions/${r.id}`, { body: { version: version.current } }); await onRestored(); } catch (error) { alert((error as Error).message); } } }}>Restore</button></li>
        ))}</ul>
      ) : <p className="small muted">Revisions are saved when you publish and every 10 minutes while editing.</p>)}
    </section>
  );
}

function Corrections({ post, version, beforeChange, onAdded }: { post: Post; version: React.RefObject<number>; beforeChange: () => Promise<void>; onAdded: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <section className="side-card">
      <h3>Corrections</h3>
      {post.corrections.length ? <ul className="rev-list" role="list">{post.corrections.map((c, i) => <li key={i}><span><strong>{c.kind}</strong> · {fmtDateTime(c.at)}<br />{c.text}</span></li>)}</ul> : <p className="small muted">No correction notes.</p>}
      {!open ? <button className="btn btn-ghost btn-sm" onClick={() => setOpen(true)}>Add a correction note</button> : (
        <Modal title="Add a correction note" onClose={() => setOpen(false)}>
          <p className="small muted">Published with the article using today’s date. Notes are permanent and can’t be edited or removed. Fix the text itself as well.</p>
          <form method="post" className="form" onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            try { await beforeChange(); await api(`/admin/posts/${post.id}/corrections`, { body: { version:version.current, kind: f.get("kind"), text: f.get("text") } }); setOpen(false); await onAdded(); } catch (ex) { setErr((ex as Error).message); }
          }}>
            <ErrorNote error={err} />
            <label>Type<select name="kind"><option value="correction">Correction — a factual error was fixed</option><option value="clarification">Clarification — wording could mislead</option><option value="update">Update — new information added</option></select></label>
            <label>Public note<textarea name="text" rows={4} minLength={10} maxLength={1500} required /></label>
            <div className="modal-actions"><button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button><button className="btn btn-primary">Publish note</button></div>
          </form>
        </Modal>
      )}
    </section>
  );
}

function Preview({ id, title, summary, featured, bodyOnly }: { id: string; title: string; summary: string; featured: Media | null; bodyOnly?: boolean }) {
  const [data, setData] = useState<{ blocks: Parameters<typeof BlockView>[0]["blocks"] } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { api<typeof data>(`/cms/posts/${id}/preview`).then(setData).catch((e) => setErr((e as Error).message)); }, [id]);
  return (
    <div className="preview">
      {!bodyOnly && <><h1 className="preview-title">{title}</h1><p className="preview-dek">{summary}</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {featured && <img src={featured.url} alt={featured.alt} className="preview-feat" />}</>}
      <ErrorNote error={err} />
      {data ? <BlockView blocks={data.blocks} /> : !err && <Loading />}
    </div>
  );
}

type Presence = { userId: string; name: string; since: string };

/** Heartbeat while this article is open; returns the other staff who have it open right now. */
function usePresence(id: string) {
  const [others, setOthers] = useState<Presence[]>([]);
  const [since, setSince] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    const beat = () => { if (document.visibilityState === "visible") api<{ since: string; others: Presence[] }>(`/cms/posts/${id}/presence`, { body: {} }).then((r) => { if (alive) { setOthers(r.others); setSince(r.since); } }).catch(() => undefined); };
    beat();
    const t = setInterval(beat, 15_000);
    const leave = () => { fetch(`/api/v1/cms/posts/${id}/presence`, { method: "DELETE", keepalive: true, credentials: "same-origin" }); };
    document.addEventListener("visibilitychange", beat);
    addEventListener("pagehide", leave);
    return () => { alive = false; clearInterval(t); document.removeEventListener("visibilitychange", beat); removeEventListener("pagehide", leave); leave(); };
  }, [id]);
  return { others, since };
}
