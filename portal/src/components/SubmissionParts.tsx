"use client";

import { fmtDateTime, SITE_URL } from "@/lib/api";

export type SubView = {
  id: string; code: string; type: string; title: string; abstract: string; areaTopic: string; areaSub: string | null; keywords: string[];
  status: string; currentVersion: number; editRevision:number; submittedAt: string | null; createdAt: string; access: string;
  author: { name: string; email: string } | null; editor: { name: string } | null; editorId?: string | null;
  versions: { version: number; body: string; coverNote?: string | null; createdAt: string }[];
  reviews: { label?: string; id?: string; reviewerName?: string; reviewerEmail?: string; reviewerId?: string; status?: string; version: number; recommendation: string | null; commentsToAuthor: string | null; commentsToEditor?: string | null; submittedAt: string | null; dueAt?: string | null }[];
  events: { kind: string; note: string | null; at: string; actor?: string | null; visibleToAuthor?: boolean }[];
};

export const EVENT_LABEL: Record<string, string> = {
  created: "Draft created", submitted: "Submitted", resubmitted: "Revised version submitted", withdrawn: "Withdrawn", editor_assigned: "Editor assigned",
  desk_rejected: "Declined at desk check", sent_to_review: "Sent to peer review", revisions_requested: "Revisions requested", recommended: "Recommended for publication",
  approved: "Final approval given", returned_to_editor: "Returned to editor", rejected: "Declined", published: "Published", reviewer_invited: "Reviewer invited",
  review_accepted: "Reviewer accepted", review_declined: "Reviewer declined", review_submitted: "Review received",
};

export function Timeline({ events }: { events: SubView["events"] }) {
  return (
    <ol role="list" className="timeline">
      {[...events].reverse().map((e, i) => (
        <li key={i}><strong>{EVENT_LABEL[e.kind] ?? e.kind}</strong>{e.actor ? <span className="muted"> · {e.actor}</span> : null}{e.visibleToAuthor === false && <span className="badge tone-grey" style={{ marginLeft: 6 }}>Internal</span>}<time>{fmtDateTime(e.at)}</time>{e.note && <p className="note">{e.kind === "published" ? <a href={`${SITE_URL}${e.note}`} target="_blank" rel="noopener">{e.note}</a> : e.note}</p>}</li>
      ))}
    </ol>
  );
}

export function Manuscript({ s, version }: { s: SubView; version?: number }) {
  const v = s.versions.find((x) => x.version === (version ?? s.versions[0]?.version)) ?? s.versions[0];
  return (
    <div className="manuscript">
      <p className="ms-meta">{s.code} · {s.type} · version {v?.version ?? 1}</p>
      <h2 className="ms-title">{s.title}</h2>
      {s.abstract && <p className="ms-abstract">{s.abstract}</p>}
      <div className="ms-body">{(v?.body ?? "").split(/\n{2,}/).filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}</div>
    </div>
  );
}

