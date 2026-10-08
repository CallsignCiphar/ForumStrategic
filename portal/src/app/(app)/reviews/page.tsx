"use client";

import Link from "next/link";
import { ErrorNote, Loading, StatusBadge } from "@/components/kit";
import { Card, Empty, PageHeader } from "@/components/ui";
import { fmtDate } from "@/lib/api";
import { useApi } from "@/lib/session";

type R = { id: string; status: string; dueAt: string | null; recommendation: string | null; submittedAt: string | null; submission: { code: string; title: string; type: string; areaTopic: string } };

export default function ReviewsPage() {
  const { data, error, loading } = useApi<{ reviews: R[] }>("/reviews");
  const open = data?.reviews.filter((r) => r.status === "invited" || r.status === "accepted") ?? [];
  const done = data?.reviews.filter((r) => r.status === "submitted") ?? [];
  return (
    <>
      <PageHeader eyebrow="Reviewing" title="My reviews" sub="Manuscripts are anonymised. Your identity is never shown to authors." />
      <ErrorNote error={error} />
      {loading ? <Loading /> : (
        <div className="stack">
          <Card title={`Open (${open.length})`} pad={false}>
            {open.length ? <List rows={open} /> : <div className="card-body"><Empty title="Nothing waiting" text="New invitations from the editors will appear here." /></div>}
          </Card>
          <Card title={`Completed (${done.length})`} pad={false}>
            {done.length ? <List rows={done} /> : <div className="card-body"><p className="muted">No completed reviews yet.</p></div>}
          </Card>
        </div>
      )}
    </>
  );
}

function List({ rows }: { rows: R[] }) {
  return (
    <table className="table">
      <thead><tr><th>Manuscript</th><th>Type</th><th>Status</th><th>Due</th></tr></thead>
      <tbody>{rows.map((r) => (
        <tr key={r.id}>
          <td><Link className="row-title" href={`/reviews/${r.id}`}>{r.submission.title}</Link><br /><span className="small muted mono">{r.submission.code}</span></td>
          <td>{r.submission.type}</td>
          <td><StatusBadge status={r.status === "submitted" ? r.recommendation ?? "submitted" : r.status} /></td>
          <td>{fmtDate(r.dueAt)}</td>
        </tr>
      ))}</tbody>
    </table>
  );
}
