"use client";

import Link from "next/link";
import { ErrorNote, Loading, StatusBadge } from "@/components/kit";
import { Card, Empty, PageHeader } from "@/components/ui";
import { ago } from "@/lib/api";
import { useApi } from "@/lib/session";

type Sub = { id: string; code: string; type: string; title: string; status: string; author: string | null; updatedAt: string; reviews: { total: number; done: number } };

export default function Approvals() {
  const { data, error, loading } = useApi<{ submissions: Sub[] }>("/submissions?scope=all&status=awaiting_approval,approved");
  return (
    <>
      <PageHeader eyebrow="Publishing" title="Final approval" sub="Recommended by an editor. Approve, return to the editor, or decline — then publish." />
      <ErrorNote error={error} />
      <Card pad={false}>
        {loading ? <div className="card-body"><Loading /></div> : !data?.submissions.length ? <div className="card-body"><Empty title="All clear" text="Nothing is waiting for final approval." /></div> : (
          <table className="table">
            <thead><tr><th>Submission</th><th>Author</th><th>Reviews</th><th>Stage</th><th>Updated</th></tr></thead>
            <tbody>{data.submissions.map((s) => (
              <tr key={s.id}>
                <td><Link className="row-title" href={`/editor/${s.id}`}>{s.title}</Link><br /><span className="small muted mono">{s.code} · {s.type}</span></td>
                <td>{s.author}</td><td>{s.reviews.done}/{s.reviews.total}</td><td><StatusBadge status={s.status} /></td><td>{ago(s.updatedAt)}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </Card>
    </>
  );
}
