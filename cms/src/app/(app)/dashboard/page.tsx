"use client";

import Link from "next/link";
import { I } from "@/components/Icons";
import { ErrorNote, Loading } from "@/components/kit";
import { Card, PageHeader, Stat } from "@/components/ui";
import { ago, fmtDateTime } from "@/lib/api";
import { useApi, useSession } from "@/lib/session";

type Stats = { counts: Record<string, number>; scheduled: { id: string; title: string; scheduledAt: string }[]; recent: { id: string; title: string; status: string; updatedAt: string; by: string | null }[]; media: number };

export default function Dashboard() {
  const { me, can } = useSession();
  const { data, error } = useApi<Stats>("/cms/stats");
  return (
    <>
      <PageHeader eyebrow="PSF CMS" title={`Hello, ${me?.name.split(" ")[0]}`} sub="Write, edit and publish everything readers see on forumstrategic.com."
        actions={can("posts.create") && <Link href="/articles/new" className="btn btn-primary"><I.Plus /> New article</Link>} />
      <ErrorNote error={error} />
      {!data ? <Loading /> : <>
        <div className="stats">
          <Stat label="Published" value={String(data.counts.published ?? 0)} />
          <Stat label="Drafts" value={String(data.counts.draft ?? 0)} />
          <Stat label="Scheduled" value={String(data.counts.scheduled ?? 0)} />
          <Stat label="CMS uploads" value={String(data.media)} />
        </div>
        <div className="grid-main" style={{ marginTop: 20 }}>
          <Card title="Recently edited">
            {data.recent.length ? <ul className="list-plain" role="list">{data.recent.map((r) => (
              <li key={r.id}><Link href={`/articles/${r.id}`} className="row-title">{r.title}</Link><span className="small muted"> · {r.status} · {ago(r.updatedAt)}{r.by ? ` by ${r.by}` : ""}</span></li>
            ))}</ul> : <p className="muted">Nothing edited in the CMS yet.</p>}
          </Card>
          <Card title="Scheduled">
            {data.scheduled.length ? <ul className="list-plain" role="list">{data.scheduled.map((r) => (
              <li key={r.id}><Link href={`/articles/${r.id}`} className="row-title">{r.title}</Link><span className="small muted"> · {fmtDateTime(r.scheduledAt)}</span></li>
            ))}</ul> : <p className="muted">Nothing scheduled.</p>}
          </Card>
        </div>
      </>}
    </>
  );
}
