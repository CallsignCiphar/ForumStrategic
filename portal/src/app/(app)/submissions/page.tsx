"use client";

import Link from "next/link";
import { I } from "@/components/Icons";
import { ErrorNote, Loading, StatusBadge } from "@/components/kit";
import { Card, Empty, PageHeader } from "@/components/ui";
import { fmtDate } from "@/lib/api";
import { useApi } from "@/lib/session";

type Sub = { id: string; code: string; type: string; title: string; status: string; updatedAt: string; submittedAt: string | null; reviews: { total: number; done: number } };

export default function MySubmissions() {
  const { data, error, loading } = useApi<{ submissions: Sub[] }>("/submissions");
  return (
    <>
      <PageHeader eyebrow="Workspace" title="My submissions" actions={<Link href="/submissions/new" className="btn btn-primary"><I.Plus size={16} /> New submission</Link>} />
      <ErrorNote error={error} />
      <Card pad={false}>
        {loading ? <div className="card-body"><Loading /></div> : !data?.submissions.length ? <div className="card-body"><Empty title="No submissions yet" text="Start a draft — it saves to your account and nothing is sent until you submit." /></div> : (
          <table className="table">
            <thead><tr><th>Submission</th><th>Type</th><th>Status</th><th>Reviews</th><th>Updated</th></tr></thead>
            <tbody>
              {data.submissions.map((s) => (
                <tr key={s.id}>
                  <td><Link href={`/submissions/${s.id}`} className="row-title">{s.title}</Link><br /><span className="small muted mono">{s.code}</span></td>
                  <td>{s.type}</td>
                  <td><StatusBadge status={s.status} /></td>
                  <td>{s.reviews.total ? `${s.reviews.done}/${s.reviews.total}` : "—"}</td>
                  <td>{fmtDate(s.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}
