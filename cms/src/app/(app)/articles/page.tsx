"use client";

import Link from "next/link";
import { useState } from "react";
import { Pager } from "@/components/Pager";
import { I } from "@/components/Icons";
import { ErrorNote, Loading } from "@/components/kit";
import { Card, PageHeader } from "@/components/ui";
import { ago, fmtDate, fmtDateTime, SITE_URL, TOPICS } from "@/lib/api";
import { useApi, useSession, useDebounced } from "@/lib/session";

type Row = { id: string; slug: string; source: string; status: string; title: string; format: string; topic: string; byline: string | null; publishedAt: string | null; scheduledAt: string | null; updatedAt: string; changed: boolean; editing: string[] };
const FILTERS = [["", "All"], ["draft", "Drafts"], ["scheduled", "Scheduled"], ["published", "Published"], ["under_review", "Hidden"], ["archived", "Archived"]] as const;
const LABEL: Record<string, string> = { draft: "Draft", scheduled: "Scheduled", published: "Published", under_review: "Hidden", archived: "Archived", deleted: "Deleted", in_review: "In review" };
const TONE: Record<string, string> = { draft: "grey", scheduled: "violet", published: "green", under_review: "amber", archived: "grey", deleted: "red" };

export default function Articles() {
  const { can } = useSession();
  const [status, setStatus] = useState("");
  const [source, setSource] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const query = useDebounced(q);
  const qs = new URLSearchParams({ page: String(page), ...(status && { status }), ...(source && { source }), ...(query && { q: query }) }).toString();
  const { data, error, loading } = useApi<{ posts: Row[]; counts: Record<string, number>; page: number; pageCount: number; total: number; pageSize: number }>(`/cms/posts${qs ? `?${qs}` : ""}`);
  return (
    <>
      <PageHeader eyebrow="Content" title="Articles" sub="Everything on the site: articles written here, pieces published from the submissions pipeline, and the PakStrategic archive."
        actions={can("posts.create") && <Link href="/articles/new" className="btn btn-primary"><I.Plus /> New article</Link>} />
      <div className="filters">
        <div className="seg" role="tablist" aria-label="Status">
          {FILTERS.map(([k, l]) => <button key={k} role="tab" aria-selected={status === k} onClick={() => { setStatus(k); setPage(1); }}>{l}{k && data?.counts[k] ? <em>{data.counts[k]}</em> : null}</button>)}
        </div>
        <select value={source} onChange={(e) => { setSource(e.target.value); setPage(1); }} aria-label="Source"><option value="">All sources</option><option value="native">Written for PSF</option><option value="archive">PakStrategic archive</option></select>
        <input type="search" placeholder="Search headlines" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search headlines" />
      </div>
      <ErrorNote error={error} />
      <Card pad={false}>
        {loading && !data ? <div className="card-body"><Loading /></div> : (
          <div className="table-scroll" role="region" aria-label="Article list" tabIndex={0}><table className="table">
            <thead><tr><th>Article</th><th>Status</th><th>Section</th><th>Updated</th><th /></tr></thead>
            <tbody>
              {data?.posts.map((p) => (
                <tr key={p.id}>
                  <td><Link href={`/articles/${p.id}`} className="row-title">{p.title}</Link><br />
                    <span className="small muted">{p.byline ?? "—"} · {p.format} · {p.source === "archive" ? "Archive" : "PSF"}{p.publishedAt ? ` · published ${fmtDate(p.publishedAt)}` : ""}</span></td>
                  <td><span className={`badge tone-${TONE[p.status] ?? "grey"}`}>{LABEL[p.status] ?? p.status}</span>
                    {p.changed && <><br /><span className="small" style={{ color: "var(--amber)" }}>Unpublished changes</span></>}
                    {p.scheduledAt && <><br /><span className="small muted">{fmtDateTime(p.scheduledAt)}</span></>}
                    {p.editing.length > 0 && <><br /><span className="editing-pill" title="Has this article open right now">✎ {p.editing.join(", ")}</span></>}</td>
                  <td className="small">{TOPICS.find((t) => t.slug === p.topic)?.name ?? p.topic}</td>
                  <td className="small">{ago(p.updatedAt)}</td>
                  <td>{p.status === "published" && <a className="btn btn-text btn-sm" href={`${SITE_URL}/articles/${p.slug}`} target="_blank" rel="noopener">View <I.External size={12} /></a>}</td>
                </tr>
              ))}
              {data && !data.posts.length && <tr><td colSpan={5} className="muted">No articles match.</td></tr>}
            </tbody>
          </table></div>
        )}
      </Card>
      {data && <Pager {...data} busy={loading} onPage={setPage} />}
    </>
  );
}
