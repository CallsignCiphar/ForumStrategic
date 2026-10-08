"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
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
  if (me && !me.permissions.includes("submission.create")) {
    return <Card><p>Submitting requires the contributor role. <a href="/apply" className="link">Apply here</a> — it only takes a minute.</p></Card>;
  }
  return (
    <>
      <PageHeader eyebrow="New submission" title="Start a submission" sub={call ? `For the call: ${call.replace(/-/g, " ")}` : "Saved to your account. Nothing reaches the editors until you press Submit."} back={{ href: "/submissions", label: "My submissions" }} />
      <Card>
        <SubmissionForm
          initial={{ type, title: "", abstract: "", areaTopic: "defence", areaSub: "land", keywords: [], body: "" }}
          submitLabel="Submit to the editors" error={err} busy={busy} declaration
          onSave={async (d, intent) => {
            setBusy(true); setErr(null);
            try {
              const { submission } = await api<{ submission: { id: string; code: string } }>("/submissions", { body: { ...d, callSlug: call } });
              if (intent === "submit") await api(`/submissions/${submission.id}/actions`, { body: { action: "submit", declaration: true } });
              flash(intent === "submit" ? "Submitted" : "Draft saved", `${submission.code} — ${intent === "submit" ? "an editor will check it within 7 days." : "keep editing any time."}`);
              router.push(`/submissions/${submission.id}`);
            } catch (e) { setErr((e as ApiError).message); setBusy(false); }
          }}
        />
      </Card>
    </>
  );
}
export default function Page() { return <Suspense><NewSubmission /></Suspense>; }
