"use client";

import { useState } from "react";
import { useToast } from "@/components/Toast";
import { ErrorNote, StatusBadge } from "@/components/kit";
import { Card, PageHeader } from "@/components/ui";
import { api, ApiError, fmtDate } from "@/lib/api";
import { useApi, useSession } from "@/lib/session";

type App = { id: string; kind: string; status: string; createdAt: string; note: string | null };

export default function ApplyPage() {
  const { me } = useSession();
  const toast = useToast();
  const apps = useApi<{ applications: App[] }>("/applications");
  const [kind, setKind] = useState<"contributor" | "reviewer">(me?.roles.includes("contributor") ? "reviewer" : "contributor");
  const [err, setErr] = useState<string | null>(null);
  if (!me) return null;
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const el = e.currentTarget;
    const f = new FormData(el);
    try {
      await api("/applications", { body: { kind, statement: f.get("statement"), credentials: f.get("credentials") || undefined, links: f.get("links") || undefined } });
      el.reset(); apps.reload(); toast("Application sent", "Moderators usually reply within a week.");
    } catch (ex) { setErr((ex as ApiError).message); }
  }
  return (
    <>
      <PageHeader eyebrow="Get involved" title="Apply for a role" sub="Contributors submit papers and analysis. Reviewers assess manuscripts in their field, anonymously." />
      <div className="grid-main">
        <Card title="Your application">
          <form method="post" className="form" onSubmit={submit}>
            <ErrorNote error={err} />
            <div className="seg" role="group" aria-label="Role">
              {(["contributor", "reviewer"] as const).map((k) => (
                <button key={k} type="button" aria-pressed={kind === k} disabled={me.roles.includes(k)} onClick={() => setKind(k)}>{k === "contributor" ? "Contributor" : "Reviewer"}{me.roles.includes(k) && " ✓"}</button>
              ))}
            </div>
            <label>{kind === "contributor" ? "What would you like to write about, and why PSF?" : "Your fields of expertise and reviewing experience"}
              <textarea name="statement" rows={6} minLength={80} maxLength={3000} required />
            </label>
            <label>Qualifications / position<input name="credentials" maxLength={1000} placeholder="e.g. PhD candidate, NDU; 3 peer-reviewed articles" /></label>
            <label>Links (publications, ORCID, LinkedIn)<input name="links" maxLength={600} /></label>
            <button className="btn btn-primary" type="submit">Send application</button>
          </form>
        </Card>
        <Card title="Your applications">
          {apps.data?.applications.length ? (
            <ul role="list" className="feed">
              {apps.data.applications.map((a) => (
                <li key={a.id}><span><strong style={{ textTransform: "capitalize" }}>{a.kind}</strong><br /><span className="small muted">{fmtDate(a.createdAt)}{a.note ? ` · ${a.note}` : ""}</span></span><StatusBadge status={a.status === "pending" ? "submitted" : a.status === "approved" ? "published" : "rejected"} /></li>
              ))}
            </ul>
          ) : <p className="muted">No applications yet.</p>}
        </Card>
      </div>
    </>
  );
}
