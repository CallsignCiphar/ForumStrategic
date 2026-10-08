"use client";

import { Fragment, useState } from "react";
import { ErrorNote, Loading } from "@/components/kit";
import { Card, PageHeader } from "@/components/ui";
import { fmtDateTime } from "@/lib/api";
import { useApi } from "@/lib/session";

type E = { id: number; actorEmail: string | null; action: string; targetType: string | null; targetId: string | null; before: unknown; after: unknown; ip: string | null; createdAt: string };
const GROUPS = [["", "All"], ["auth.", "Sign-ins & security"], ["submission.", "Submissions"], ["post.", "Content"], ["user.", "Accounts"], ["application.", "Applications"], ["report.", "Reports"], ["atlas.", "Atlas"]];

export default function Audit() {
  const [action, setAction] = useState("");
  const [actor, setActor] = useState("");
  const { data, error, loading } = useApi<{ entries: E[] }>(`/admin/audit?action=${action}&actor=${encodeURIComponent(actor)}`);
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <PageHeader eyebrow="Administration" title="Audit log" sub="Append-only record of every sign-in, decision and staff action. Not even the application can edit or delete it." />
      <div className="toolbar">
        <div className="seg">{GROUPS.map(([k, l]) => <button key={k} aria-pressed={action === k} onClick={() => setAction(k)}>{l}</button>)}</div>
        <input type="search" placeholder="Filter by staff email…" value={actor} onChange={(e) => setActor(e.target.value)} />
      </div>
      <ErrorNote error={error} />
      <Card pad={false}>
        {loading && !data ? <div className="card-body"><Loading /></div> : (
          <table className="table">
            <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Target</th><th>IP</th></tr></thead>
            <tbody>{data?.entries.map((e) => (
              <Fragment key={e.id}>
                <tr onClick={() => setOpen(open === e.id ? null : e.id)} style={{ cursor: "pointer" }}>
                  <td className="small">{fmtDateTime(e.createdAt)}</td>
                  <td className="small">{e.actorEmail ?? "system"}</td>
                  <td className="mono">{e.action}</td>
                  <td className="small mono">{e.targetType ? `${e.targetType}:${(e.targetId ?? "").slice(0, 36)}` : "—"}</td>
                  <td className="small mono">{e.ip}</td>
                </tr>
                {open === e.id && (e.before || e.after) ? <tr><td colSpan={5}><pre className="mono" style={{ whiteSpace: "pre-wrap", margin: 0 }}>{JSON.stringify({ before: e.before, after: e.after }, null, 2)}</pre></td></tr> : null}
              </Fragment>
            ))}</tbody>
          </table>
        )}
      </Card>
    </>
  );
}
