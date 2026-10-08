"use client";

import { useState } from "react";
import { ActionDialog, ErrorNote, Loading } from "@/components/kit";
import { useToast } from "@/components/Toast";
import { Card, Empty, PageHeader } from "@/components/ui";
import { api, fmtDateTime, SITE_URL } from "@/lib/api";
import { useApi } from "@/lib/session";

type Report = { id: string; targetType: string; targetId: string; reason: string; details: string | null; reporter: string | null; status: string; resolution: string | null; createdAt: string; post: { id: string; title: string; status: string } | null };

export default function Reports() {
  const toast = useToast();
  const [status, setStatus] = useState("open");
  const { data, error, loading, reload } = useApi<{ reports: Report[] }>(`/admin/reports?status=${status}`);
  const [dlg, setDlg] = useState<{ r: Report; kind: "hide" | "actioned" | "dismissed" } | null>(null);
  return (
    <>
      <PageHeader eyebrow="Moderation" title="Reports" sub="Readers flag inaccurate, harmful or infringing content. Investigate, act, and close each report with a note." />
      <div className="toolbar"><div className="seg">{["open", "actioned", "dismissed"].map((s) => <button key={s} aria-pressed={status === s} onClick={() => setStatus(s)} style={{ textTransform: "capitalize" }}>{s}</button>)}</div></div>
      <ErrorNote error={error} />
      {loading && !data ? <Loading /> : !data?.reports.length ? <Card><Empty title="No reports" text={status === "open" ? "Nothing needs attention right now." : "Nothing here yet."} /></Card> : (
        <div className="stack">
          {data.reports.map((r) => (
            <Card key={r.id}>
              <div className="stack">
                <div className="row-gap"><span className="badge tone-amber" style={{ textTransform: "capitalize" }}>{r.reason}</span><span className="small muted">{fmtDateTime(r.createdAt)} · {r.reporter ?? "Anonymous reader"}</span></div>
                <strong>{r.post ? <a href={`${SITE_URL}/articles/${r.targetId}`} target="_blank" rel="noopener">{r.post.title}</a> : `${r.targetType}: ${r.targetId}`}</strong>
                {r.details && <p className="review-box">{r.details}</p>}
                {r.resolution && <p className="small"><strong>Resolution:</strong> {r.resolution}</p>}
                {r.status === "open" && (
                  <div className="actions-inline">
                    {r.post && r.post.status === "published" && <button className="btn btn-warn btn-sm" onClick={() => setDlg({ r, kind: "hide" })}>Hide article & action</button>}
                    <button className="btn btn-primary btn-sm" onClick={() => setDlg({ r, kind: "actioned" })}>Mark actioned</button>
                    <button className="btn btn-ghost btn-sm" onClick={() => setDlg({ r, kind: "dismissed" })}>Dismiss</button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
      {dlg && (
        <ActionDialog title={dlg.kind === "hide" ? "Hide the article and close the report?" : dlg.kind === "actioned" ? "Mark as actioned" : "Dismiss this report"}
          text={dlg.kind === "hide" ? "The article is removed from the site until restored from Content." : undefined}
          confirm={dlg.kind === "hide" ? "Hide & close" : "Close report"} tone={dlg.kind === "hide" ? "warn" : "primary"} needNote
          onClose={() => setDlg(null)}
          onConfirm={async (note) => {
            if (dlg.kind === "hide" && dlg.r.post) await api(`/admin/posts/${dlg.r.post.id}/status`, { body: { status: "under_review", note } });
            await api(`/admin/reports/${dlg.r.id}`, { body: { status: dlg.kind === "dismissed" ? "dismissed" : "actioned", resolution: note } });
            await reload(); toast("Report closed");
          }} />
      )}
    </>
  );
}
