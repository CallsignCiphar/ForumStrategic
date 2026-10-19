"use client";

import { useState } from "react";
import { ErrorNote, Loading } from "@/components/kit";
import { useToast } from "@/components/Toast";
import { Card, PageHeader } from "@/components/ui";
import { api, fmtDate } from "@/lib/api";
import { useApi } from "@/lib/session";

type F = { id: string; name: string; status: string; region: string; parties: string; summary: string; whyItMatters: string; milestones: { date: string; text: string }[]; published: boolean; reviewedAt: string | null; updatedAt: string };
const STATUSES = ["Active conflict", "High tension", "Watch"];
const TONE: Record<string, string> = { "Active conflict": "red", "High tension": "amber", Watch: "blue" };

export default function AtlasEditor() {
  const toast = useToast();
  const { data, error, loading, reload } = useApi<{ flashpoints: F[] }>("/admin/flashpoints");
  const [edit, setEdit] = useState<F | null>(null);
  const [err, setErr] = useState<string | null>(null);
  return (
    <>
      <PageHeader eyebrow="Editorial" title="Atlas flashpoints" sub="Keep every flashpoint’s status, summary and timeline current. Each change is logged with before/after." />
      <ErrorNote error={error} />
      <Card pad={false}>
        {loading && !data ? <div className="card-body"><Loading /></div> : (
          <table className="table">
            <thead><tr><th>Flashpoint</th><th>Region</th><th>Status</th><th>Last reviewed</th><th /></tr></thead>
            <tbody>{data?.flashpoints.map((f) => (
              <tr key={f.id}>
                <td><strong>{f.name}</strong><br /><span className="small muted">{f.parties}</span></td>
                <td className="small">{f.region}</td>
                <td><span className={`badge tone-${TONE[f.status]}`}>{f.status}</span>{!f.published && <span className="badge tone-grey" style={{ marginLeft: 4 }}>Hidden</span>}</td>
                <td className="small">{fmtDate(f.reviewedAt ?? f.updatedAt)}</td>
                <td><button className="btn btn-ghost btn-sm" onClick={() => { setErr(null); setEdit(f); }}>Update</button></td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </Card>
      {edit && (
        <div className="modal-back" onClick={(e) => e.target === e.currentTarget && setEdit(null)}>
          <form method="post" className="modal form" role="dialog" aria-modal="true" onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const milestones = String(f.get("milestones")).split("\n").map((l) => l.trim()).filter(Boolean).map((l) => { const [date, ...rest] = l.split("|"); return { date: date.trim(), text: rest.join("|").trim() }; });
            try {
              await api(`/admin/flashpoints/${edit.id}`, { method: "PATCH", body: { status: f.get("status"), summary: f.get("summary"), whyItMatters: f.get("why"), parties: f.get("parties"), milestones, published: f.get("published") === "on" } });
              setEdit(null); reload(); toast("Flashpoint updated", edit.name);
            } catch (ex) { setErr((ex as Error).message); }
          }}>
            <h2>{edit.name}</h2>
            <ErrorNote error={err} />
            <label>Status<select name="status" defaultValue={edit.status}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
            <label>Parties<input name="parties" defaultValue={edit.parties} maxLength={200} /></label>
            <label>Summary<textarea name="summary" rows={4} defaultValue={edit.summary} maxLength={800} /></label>
            <label>Why it matters for Pakistan<textarea name="why" rows={3} defaultValue={edit.whyItMatters} maxLength={600} /></label>
            <label>Milestones — one per line, “date | what happened”<textarea name="milestones" rows={5} defaultValue={edit.milestones.map((m) => `${m.date} | ${m.text}`).join("\n")} /></label>
            <label className="check"><input type="checkbox" name="published" defaultChecked={edit.published} /> Show on the public Atlas</label>
            <div className="modal-actions"><button type="button" className="btn btn-ghost" onClick={() => setEdit(null)}>Cancel</button><button className="btn btn-primary" type="submit">Save & mark reviewed</button></div>
          </form>
        </div>
      )}
    </>
  );
}
