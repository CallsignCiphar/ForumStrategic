"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { I } from "@/components/Icons";
import { StatusBadge, ErrorNote, Loading } from "@/components/kit";
import { Card, Empty, PageHeader, Stat } from "@/components/ui";
import { ago } from "@/lib/api";
import { useApi, useSession } from "@/lib/session";
import type { Stats } from "@/lib/shell-data";

type Sub = { id: string; code: string; title: string; status: string; updatedAt: string };
type Review = { id: string; status: string; dueAt: string | null; submission: { code: string; title: string; id: string } };

function Dashboard() {
  const { me, can } = useSession();
  const welcome = useSearchParams().get("welcome");
  const stats = useApi<Stats>(can("stats.view") ? "/admin/stats" : null);
  const subs = useApi<{ submissions: Sub[] }>(can("submission.own") ? "/submissions" : null);
  const reviews = useApi<{ reviews: Review[] }>(can("review.perform") ? "/reviews" : null);
  const apps = useApi<{ applications: { kind: string; status: string; createdAt: string }[] }>("/applications");
  if (!me) return null;
  const s = stats.data;
  const openReviews = reviews.data?.reviews.filter((r) => r.status === "invited" || r.status === "accepted") ?? [];

  return (
    <>
      <PageHeader eyebrow="Dashboard" title={`Welcome${welcome ? "" : " back"}, ${me.name.split(" ")[0]}`} sub="Everything that needs your attention, in one place." />
      {welcome && <p className="alert alert-ok" style={{ marginBottom: 20 }}>Your account has been created. Confirm your email before applying to contribute. You can check verification and request a new link in Account & security.</p>}

      {s && (
        <div className="stats">
          {can("pipeline.view") && <Link href="/editor"><Stat label="Waiting for an editor" value={String(s.submitted)} icon={<I.Inbox />} /></Link>}
          {can("pipeline.approve") && <Link href="/approvals"><Stat label="Awaiting final approval" value={String(s.awaiting)} icon={<I.Send />} /></Link>}
          {can("reports.handle") && <Link href="/moderation/reports"><Stat label="Open reports" value={String(s.openReports)} icon={<I.Shield />} /></Link>}
          {can("applications.review") && <Link href="/moderation/applications"><Stat label="Pending applications" value={String(s.pendingApps)} icon={<I.Users />} /></Link>}
          {can("users.view") && <Link href="/admin/users"><Stat label="Accounts" value={String(s.users)} delta={`+${s.newUsers} this week`} icon={<I.User />} /></Link>}
          <Stat label="Published posts" value={String(s.published)} icon={<I.Book />} />
        </div>
      )}

      <div className="grid-2" style={{ marginTop: 24 }}>
        {can("submission.own") && (
          <Card title="My submissions" action={<Link href="/submissions/new" className="btn btn-primary btn-sm"><I.Plus size={16} /> New</Link>}>
            {subs.error ? <ErrorNote error={subs.error} /> : subs.loading ? <Loading /> : subs.data?.submissions.length ? (
              <ul role="list" className="feed">
                {subs.data.submissions.slice(0, 5).map((x) => (
                  <li key={x.id}><Link href={`/submissions/${x.id}`}><span><strong>{x.title}</strong><br /><span className="small muted">{x.code} · updated {ago(x.updatedAt)}</span></span><StatusBadge status={x.status} /></Link></li>
                ))}
              </ul>
            ) : <Empty title="Nothing yet" text="Start your first submission. Use Save draft to keep your progress before leaving." />}
          </Card>
        )}
        {can("review.perform") && (
          <Card title="Review requests">
            {reviews.error ? <ErrorNote error={reviews.error} /> : reviews.loading ? <Loading /> : openReviews.length ? (
              <ul role="list" className="feed">
                {openReviews.map((r) => (
                  <li key={r.id}><Link href={`/reviews/${r.id}`}><span><strong>{r.submission.title}</strong><br /><span className="small muted">{r.submission.code} · {r.dueAt ? `due ${new Date(r.dueAt).toDateString()}` : "no due date"}</span></span><StatusBadge status={r.status} /></Link></li>
                ))}
              </ul>
            ) : <Empty title="No open reviews" text="When editors invite you to review, it appears here." />}
          </Card>
        )}
        {!can("submission.own") && !can("review.perform") && !can("pipeline.view") && (
          <Card title="Write or review for PSF">
            <p className="muted" style={{ marginBottom: 14 }}>To submit work or review papers, verify your email and apply for a contributor or reviewer role. The editorial team will assess your application.</p>
            {apps.data?.applications.length ? (
              <ul role="list" className="feed">{apps.data.applications.map((a) => <li key={a.createdAt}><span>{a.kind} application · {ago(a.createdAt)}</span><StatusBadge status={a.status === "pending" ? "submitted" : a.status === "approved" ? "published" : "rejected"} /></li>)}</ul>
            ) : <Link href="/apply" className="btn btn-primary">Apply to contribute or review</Link>}
          </Card>
        )}
        <Card title="Your security">
          <ul role="list" className="check-pills">
            <li>{me.emailVerified ? "✓ Email confirmed" : "• Email not yet confirmed"}</li>
            <li>{me.mfaEnabled ? "✓ Two-factor sign-in on" : "• Two-factor sign-in off"}</li>
          </ul>
          <Link href="/account" className="link" style={{ display: "inline-block", marginTop: 12 }}>Manage account & security →</Link>
        </Card>
      </div>
    </>
  );
}
export default function Page() { return <Suspense><Dashboard /></Suspense>; }
