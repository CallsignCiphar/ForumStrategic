"use client";

import { AlarmClock } from "lucide-react";
import { Stat } from "./WorkspaceKit";
import { useAdminActionCounts } from "./WorkspaceShell";

const queueStages = [
  ["New submissions", "submitted,desk_review"],
  ["Under review", "in_review"],
  ["Revisions requested", "revisions_requested,returned_formatting,minor_edits"],
  ["Editor decision needed", "editor_decision"],
  ["Awaiting final approval", "awaiting_approval,approved"],
] as const;

export function ResearchQueueSummary({ counts }: { counts: { status: string; count: number }[] }) {
  const overdue = useAdminActionCounts().find(action => action.key === "overdue");
  return (
    <section aria-label="Active research queues" className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      {queueStages.map(([label, value]) => {
        const included = value.split(",");
        const count = counts.filter(entry => included.includes(entry.status)).reduce((total, entry) => total + entry.count, 0);
        return <Stat key={label} label={label} value={count} tone={value === "editor_decision" ? "brand" : "white"} href={"/admin/research?status=" + value} />;
      })}
      <Stat label="Overdue reviews" value={overdue?.count ?? "—"} icon={AlarmClock} href="/admin/research?status=&review=overdue" />
    </section>
  );
}
