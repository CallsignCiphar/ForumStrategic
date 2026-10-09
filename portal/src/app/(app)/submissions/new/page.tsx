"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useRef, useState } from "react";
import { SubmissionForm } from "@/components/SubmissionForm";
import { flash } from "@/components/Toast";
import { Card, PageHeader } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";

const TYPE_PARAM: Record<string, string> = { research: "Research paper", brief: "Policy brief", scholars: "Emerging Scholars", article: "Analysis", opinion: "Opinion", osint: "OSINT report" };

function NewSubmission() {
  const router = useRouter();
  const q = useSearchParams();
  const call = q.get("call");
  // Deep links from the sites: research.forumstrategic.com → ?type=research, the main site → ?type=article.
  const type = TYPE_PARAM[q.get("type") ?? ""] ?? "Research paper";
  const { me } = useSession();
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const savedDraft = useRef<{ id: string; code: string } | null>(null);
  if (me && !me.emailVerified) return <Card><h2>Confirm your email</h2><p>Email verification is required before creating a submission. <a href="/account" className="link">Open Account & security</a> to check your verification status or request a new link.</p></Card>;
  if (me && !me.permissions.includes("submission.create")) {
    return <Card><p>Submitting requires the contributor role. <a href="/apply" className="link">Apply here</a> and follow your application from the dashboard.</p></Card>;
  }
  return (
    <>
      <PageHeader eyebrow="New submission" title="Start a submission" sub={call ? `For the call: ${call.replace(/-/g, " ")}` : "Use Save draft to keep your progress. Nothing reaches the editors until you press Submit."} back={{ href: "/submissions", label: "My submissions" }} />
      <Card>
        <SubmissionForm
          initial={{ type, title: "", abstract: "", areaTopic: "defence", areaSub: "land", keywords: [], body: "" }}
          submitLabel="Submit to the editors" error={err} busy={busy} declaration
          onSave={async (d, intent) => {
            setBusy(true); setErr(null);
            try {
              if (!savedDraft.current) {
                const result = await api<{ submission: { id: string; code: string } }>("/submissions", { body: { ...d, callSlug: call } });
                savedDraft.current = result.submission;
              } else await api(`/submissions/${savedDraft.current.id}`, { method: "PATCH", body: d });
              const submission = savedDraft.current;
              if (intent === "submit") await api(`/submissions/${submission.id}/actions`, { body: { action: "submit", declaration: true } });
              flash(intent === "submit" ? "Submitted" : "Draft saved", `${submission.code} — ${intent === "submit" ? "follow its progress from your dashboard." : "keep editing any time."}`);
              router.push(`/submissions/${submission.id}`);
              return true;
            } catch (e) { setErr(`${savedDraft.current ? `Draft ${savedDraft.current.code} is saved. ` : ""}${(e as ApiError).message}`); setBusy(false); return false; }
          }}
        />
      </Card>
    </>
  );
}
export default function Page() { return <Suspense><NewSubmission /></Suspense>; }
