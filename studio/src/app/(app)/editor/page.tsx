"use client";

import Link from "next/link";
import { useState } from "react";
import { ErrorNote, Loading } from "@/components/kit";
import { Avatar, PageHeader } from "@/components/ui";
import { ago, initials } from "@/lib/api";
import { useApi } from "@/lib/session";

type Sub = { id: string; code: string; type: string; title: string; status: string; author: string | null; updatedAt: string; editorId: string | null; reviews: { total: number; done: number } };
const COLS = [
  { key: "submitted", label: "New" },
  { key: "desk_review", label: "Desk check" },
  { key: "in_review", label: "In review" },
  { key: "revisions_requested", label: "With author" },
  { key: "awaiting_approval", label: "Final approval" },
  { key: "approved", label: "Ready to publish" },
];

export default function Pipeline() {
  const [q, setQ] = useState("");
  const { data, error, loading } = useApi<{ submissions: Sub[] }>(`/submissions?scope=all${q ? `&q=${encodeURIComponent(q)}` : ""}`);
  return (
    <>
      <PageHeader eyebrow="Editorial" title="Pipeline" sub="Every live submission, by stage. Open a card to act on it." />
      <div className="toolbar"><input type="search" placeholder="Search by title or code (S-1043)…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <ErrorNote error={error} />
      {loading && !data ? <Loading /> : (
        <div className="kanban">
          {COLS.map((c) => {
            const rows = data?.submissions.filter((s) => s.status === c.key) ?? [];
            return (
              <section key={c.key} className="kan-col" aria-label={c.label}>
                <h2>{c.label} <span>{rows.length}</span></h2>
                {rows.map((s) => (
                  <Link key={s.id} href={`/editor/${s.id}`} className="kan-card">
                    <div className="kan-top"><span className="mono small">{s.code}</span><span className="badge tone-grey">{s.type}</span></div>
                    <strong>{s.title}</strong>
                    <div className="kan-foot">
                      <span className="kan-author">{s.author && <Avatar initials={initials(s.author)} size="sm" />} {s.author}</span>
                      {s.reviews.total > 0 && <span className="small muted">{s.reviews.done}/{s.reviews.total} reviews</span>}
                      <span className="kan-date">{ago(s.updatedAt)}</span>
                    </div>
                  </Link>
                ))}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
