"use client";

import { useState } from "react";
import { I } from "@/components/Icons";
import { ActionDialog, ErrorNote, Loading, StatusBadge } from "@/components/kit";
import { useToast } from "@/components/Toast";
import { Card, PageHeader } from "@/components/ui";
import { api, fmtDate, SITE_URL, TOPICS } from "@/lib/api";
import { useApi, useSession } from "@/lib/session";

type Post = { id: string; slug: string; source: string; status: string; title: string; format: string; topic: string; subtopic: string | null; byline: string | null; publishedAt: string | null; moderationNote: string | null; statusChangedAt: string | null };
const FILTERS = [["published", "Published"], ["under_review", "Hidden"], ["draft", "Drafts"], ["archived", "Archived"], ["deleted", "Deleted"], ["all", "All"]] as const;
const FORMATS = ["News", "Analysis", "Explainer", "Report", "Opinion", "Profile"];

export default function ContentManager() {
  const { can } = useSession();
  const toast = useToast();
  const [status, setStatus] = useState("published");
  const [q, setQ] = useState("");
  const { data, error, loading, reload } = useApi<{ posts: Post[]; counts: Record<string, number> }>(`/admin/posts?status=${status}${q ? `&q=${encodeURIComponent(q)}` : ""}`);
  const [dlg, setDlg] = useState<{ post: Post; to: string } | null>(null);
  const [edit, setEdit] = useState<Post | null>(null);
  const [fix, setFix] = useState<Post | null>(null);
  const isAdmin = can("users.ban");

  const set = async (p: Post, to: string, note?: string) => {
    await api(`/admin/posts/${p.id}/status`, { body: { status: to, note: note || undefined } });
    await reload();
    toast(to === "under_review" ? "Hidden from the site" : to === "published" ? "Live on the site" : to === "deleted" ? "Removed from the site" : "Updated", p.title);
  };
  const DIALOG: Record<string, { title: string; text: string; confirm: string; tone: "primary" | "danger" | "warn"; note: boolean | "optional" }> = {
    under_review: { title: "Hide while under review?", text: "The article disappears from the website immediately and stays hidden until restored.", confirm: "Hide now", tone: "warn", note: true },
    published: { title: "Publish / restore?", text: "The article becomes visible on the website.", confirm: "Make live", tone: "primary", note: "optional" },
    archived: { title: "Archive this article?", text: "Removed from the website but kept for the record.", confirm: "Archive", tone: "warn", note: "optional" },
    deleted: { title: "Delete from the site?", text: "Removed from the website. Admins can restore it; only a super admin can purge it permanently.", confirm: "Delete", tone: "danger", note: true },
  };

  return (
    <>
      <PageHeader eyebrow="Moderation" title="Content" sub="Every article on the site — archive and newly published. Changes take effect on the website immediately and are logged." />
      <div className="toolbar">
        <div className="seg" role="group" aria-label="Filter by status">
          {FILTERS.map(([k, l]) => <button key={k} type="button" aria-pressed={status === k} onClick={() => setStatus(k)}>{l}{data?.counts && k !== "all" && <em>{data.counts[k] ?? 0}</em>}</button>)}
        </div>
        <input type="search" placeholder="Search title or slug…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <ErrorNote error={error} />
      <Card pad={false}>
        {loading && !data ? <div className="card-body"><Loading /></div> : (
          <table className="table">
            <thead><tr><th>Article</th><th>Section</th><th>Status</th><th>Published</th><th>Actions</th></tr></thead>
            <tbody>
              {data?.posts.map((p) => (
                <tr key={p.id}>
                  <td>
                    {p.status === "published" ? <a className="row-title" href={`${SITE_URL}/articles/${p.slug}`} target="_blank" rel="noopener">{p.title} <I.External size={12} /></a> : <span className="row-title">{p.title}</span>}
                    <br /><span className="small muted">{p.byline} · {p.format} · {p.source === "archive" ? "Archive" : "Portal"}</span>
                    {p.moderationNote && p.status !== "published" && <><br /><span className="small" style={{ color: "var(--amber)" }}>Note: {p.moderationNote}</span></>}
                  </td>
                  <td className="small">{p.topic}{p.subtopic ? ` · ${p.subtopic}` : ""}</td>
                  <td><StatusBadge status={p.status} kind="post" /></td>
                  <td className="small">{fmtDate(p.publishedAt)}</td>
                  <td>
                    <div className="actions-inline">
                      {can("posts.edit") && <button className="btn btn-text btn-sm" onClick={() => setEdit(p)}>Edit</button>}
                      {can("posts.edit") && p.status === "published" && <button className="btn btn-text btn-sm" onClick={() => setFix(p)}>Correction</button>}
                      {can("posts.moderate") && p.status === "published" && <button className="btn btn-warn btn-sm" onClick={() => setDlg({ post: p, to: "under_review" })}>Hide</button>}
                      {can("posts.moderate") && ["under_review", "archived", "draft", "in_review"].includes(p.status) && <button className="btn btn-primary btn-sm" onClick={() => setDlg({ post: p, to: "published" })}>Restore</button>}
                      {can("posts.moderate") && p.status === "published" && <button className="btn btn-text btn-sm" onClick={() => setDlg({ post: p, to: "archived" })}>Archive</button>}
                      {can("posts.delete") && p.status !== "deleted" && <button className="btn btn-text btn-sm" style={{ color: "var(--red)" }} onClick={() => setDlg({ post: p, to: "deleted" })}>Delete</button>}
                      {isAdmin && p.status === "deleted" && <button className="btn btn-ghost btn-sm" onClick={() => setDlg({ post: p, to: "published" })}>Undelete</button>}
                      {can("posts.purge") && p.status === "deleted" && p.source === "studio" && (
                        <button className="btn btn-danger btn-sm" onClick={async () => { if (confirm("Permanently erase this article? This cannot be undone.")) { await api(`/admin/posts/${p.id}`, { method: "DELETE" }); reload(); } }}>Purge</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {dlg && <ActionDialog {...DIALOG[dlg.to]} needNote={DIALOG[dlg.to].note} onClose={() => setDlg(null)} onConfirm={(n) => set(dlg.post, dlg.to, n)} />}
      {fix && <AddCorrection post={fix} onClose={() => setFix(null)} onSaved={() => { setFix(null); reload(); toast("Correction published", "A dated note now appears at the end of the article."); }} />}
      {edit && <EditPost post={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); toast("Saved", "The website updates immediately."); }} />}
    </>
  );
}

function EditPost({ post, onClose, onSaved }: { post: Post; onClose: () => void; onSaved: () => void }) {
  const [err, setErr] = useState<string | null>(null);
  const full = useApi<{ post: Post & { summary: string; tags: string[] } }>(`/admin/posts/${post.id}`);
  return (
    <div className="modal-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="ep-h">
        <h2 id="ep-h">Edit article details</h2>
        {!full.data ? <Loading /> : (
          <form className="form" onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const [topic, sub] = String(f.get("area")).split("|");
            try {
              await api(`/admin/posts/${post.id}`, { method: "PATCH", body: { title: f.get("title"), summary: f.get("summary"), format: f.get("format"), topic, subtopic: sub || null, tags: String(f.get("tags")).split(",").map((s) => s.trim()).filter(Boolean) } });
              onSaved();
            } catch (ex) { setErr((ex as Error).message); }
          }}>
            <ErrorNote error={err} />
            <label>Headline<input name="title" defaultValue={full.data.post.title} maxLength={220} /></label>
            <label>Summary<textarea name="summary" rows={4} defaultValue={full.data.post.summary} maxLength={600} /></label>
            <div className="grid-2">
              <label>Format<select name="format" defaultValue={full.data.post.format}>{FORMATS.map((f) => <option key={f}>{f}</option>)}</select></label>
              <label>Section<select name="area" defaultValue={`${full.data.post.topic}|${full.data.post.subtopic ?? ""}`}>
                {TOPICS.map((t) => <optgroup key={t.slug} label={t.name}><option value={`${t.slug}|`}>{t.name} (general)</option>{t.subs.map(([s, n]) => <option key={s} value={`${t.slug}|${s}`}>{t.name} · {n}</option>)}</optgroup>)}
              </select></label>
            </div>
            <label>Tags (comma-separated)<input name="tags" defaultValue={full.data.post.tags.join(", ")} /></label>
            <div className="modal-actions"><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" type="submit">Save changes</button></div>
          </form>
        )}
      </div>
    </div>
  );
}

/** Public, dated correction note (Corrections policy). Append-only: notes can't be edited or removed afterwards. */
function AddCorrection({ post, onClose, onSaved }: { post: Post; onClose: () => void; onSaved: () => void }) {
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="modal-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="ac-h">
        <h2 id="ac-h">Add a correction note</h2>
        <p className="small muted">For “{post.title}”. The note is published at the end of the article with today’s date and can’t be edited or removed later. Fix the text itself separately if needed.</p>
        <form className="form" onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          try { await api(`/admin/posts/${post.id}/corrections`, { body: { kind: f.get("kind"), text: f.get("text") } }); onSaved(); }
          catch (ex) { setErr((ex as Error).message); }
        }}>
          <ErrorNote error={err} />
          <label>Type<select name="kind" defaultValue="correction">
            <option value="correction">Correction — a factual error was fixed</option>
            <option value="clarification">Clarification — wording could mislead</option>
            <option value="update">Update — new information added</option>
          </select></label>
          <label>Public note<textarea name="text" rows={4} minLength={10} maxLength={1500} required placeholder="An earlier version of this article said the exercise took place in 2021. It took place in 2022." /></label>
          <div className="modal-actions"><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" type="submit">Publish note</button></div>
        </form>
      </div>
    </div>
  );
}
