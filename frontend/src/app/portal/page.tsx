import {OnboardingChecklist,type OnboardingData} from '@/components/workspace/OnboardingChecklist';
import {ContributorReadership,type ContributorReadershipData} from "@/components/workspace/ContributorReadership";
import { redirect } from "next/navigation";
import Link from "next/link";
import { FilePenLine, ClipboardCheck } from "lucide-react";
import { requireWorkspaceUser, privateApi } from "@/lib/account-server";
import { contentPath, workspaceDate, STATUS_LABEL, contentFamily, IN_REVIEW_STATUSES } from "@/lib/workspace";
import { hasContributorWorkspace } from "@/lib/roles";
import { StatusBadge } from "@/components/workspace/StatusBadge";

type WorkItem = { id: string; title: string; code: string; type: string; status: string; updatedAt: string };
type Overview = {
  coauthors:{id:string;title:string;author:string}[];
  counts: { status: string; type: string; count: number }[];
  recent: WorkItem[];
  revisions: WorkItem[];
  activity: { id: number; submissionId: string; title: string; type: string; kind: string; note: string | null; at: string }[];
  assignments: { id: string; status: string; dueAt: string | null; code: string; title: string }[];
};

export default async function Portal() {
  const user = await requireWorkspaceUser();
  if (!hasContributorWorkspace(user)) redirect("/admin");
  const data = await privateApi<Overview>("/portal/overview");
  const canWrite = ["articles.submit", "reports.submit", "research.submit"].some(p => user.permissions.includes(p));
  const onboarding=canWrite?await privateApi<OnboardingData>('/me/onboarding'):null;
  const readership=canWrite?await privateApi<ContributorReadershipData>("/portal/readership"):null;
  const count = (states: readonly string[]) => data.counts.filter(c => states.includes(c.status)).reduce((n, c) => n + c.count, 0);
  const revisionCount = count(["revisions_requested","returned_formatting","minor_edits"]);
  return <>
    <div className="workspace-heading">
      <div><h1>Welcome back, {user.name.split(" ")[0]}.</h1>
        <div className="workspace-badges">{user.platformRoles.length
          ? user.platformRoles.map(r => <span className="workspace-badge" key={r.id}>{r.name}</span>)
          : user.roles.filter(r => r !== "reader").map(r => <span key={r} className="workspace-badge">{r.replaceAll("_", " ").replace(/\b\w/g, c => c.toUpperCase())}</span>)}</div>
      </div>
      <div className="btn-row">
        {user.permissions.includes("articles.submit") && <Link className="btn btn-primary" href="/portal/articles/new">Write article</Link>}
        {user.permissions.includes("reports.submit") && !user.permissions.includes("articles.submit") && <Link className="btn btn-primary" href="/portal/reports/new">Write report</Link>}
        {user.permissions.includes("research.submit") && <Link className="btn btn-outline" href="/portal/research/new">Submit research</Link>}
      </div>
    </div>
    {onboarding&&<OnboardingChecklist initial={onboarding}/>}
    {canWrite && <dl className="workspace-stats">{[
      ["Published", count(["published"])], ["In review", count(IN_REVIEW_STATUSES)],
      ["Drafts", count(["draft"])], ["Changes requested", revisionCount],
    ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
    {readership&&<ContributorReadership data={readership}/>}
    <div className="workspace-columns">
      <section className="workspace-panel">
        <div className="workspace-panel-header"><h2>{canWrite ? "Your recent work" : "Your reviews"}</h2></div>
        {!canWrite ? <div className="workspace-empty">
          <ClipboardCheck size={32} aria-hidden />
          <h3>Your review workspace</h3>
          <p>Review assigned manuscripts, respond to invitations and return to your completed reviews.</p>
          <Link className="btn btn-outline" href="/portal/reviews">View all reviews</Link>
        </div> : !data.recent.length ? <div className="workspace-empty">
          <FilePenLine size={32} aria-hidden /><h3>Your first piece starts here</h3>
          <p>Saved drafts and editorial feedback will appear in your workspace.</p>
          <Link className="btn btn-outline" href="/contributor-agreement">Read the Contributor Agreement</Link>
        </div> : <ul className="workspace-activity" role="list">{data.recent.map(item => <li key={item.id}>
          <StatusBadge status={item.status} /><p><Link href={contentPath(item)}>{item.title}</Link></p>
          <small>{item.type} · {workspaceDate(item.updatedAt)}</small>
        </li>)}</ul>}
      </section>
      <section className="workspace-panel">
        <div className="workspace-panel-header"><h2>Action needed</h2></div>
        {!data.assignments.length && !revisionCount && !data.coauthors.length ? <div className="workspace-empty">
          <h3>You’re up to date</h3><p>Editorial requests and review invitations will appear here.</p>
        </div> : <ul className="workspace-activity" role="list">
          {data.coauthors.map(a=><li key={a.id}><Link href={"/portal/coauthors/"+a.id}>Co-author invitation: {a.title}</Link><small>Invited by {a.author}</small></li>)}
          {data.assignments.map(a => <li key={a.id}>
            <Link href={"/portal/reviews/" + a.id}>{a.status === "invited" ? "Review invitation" : "Complete review"}: {a.title}</Link>
            <small>{a.code} · {a.dueAt ? "Due " + workspaceDate(a.dueAt) : "No deadline set"}</small>
            {a.dueAt && new Date(a.dueAt) < new Date() && <small className="text-danger">Overdue</small>}
          </li>)}
          {data.revisions.map(i => <li key={i.id}><Link href={contentPath(i)}>{i.title}</Link><small>Revisions requested</small></li>)}
        </ul>}
        {user.permissions.includes("submission.own")&&<Link className="btn btn-ghost" href="/portal/coauthors">View co-author invitations</Link>}
        {revisionCount > data.revisions.length && <div className="workspace-task-links">
          <p>{revisionCount} pieces need revisions. Showing the oldest {data.revisions.length} above.</p>
          {(["articles", "reports", "research"] as const).map(f => {
            const total = data.counts.filter(c => ["revisions_requested","returned_formatting","minor_edits"].includes(c.status) && contentFamily(c.type) === f).reduce((n, c) => n + c.count, 0);
            const label = f === "research" ? "research" : f === "articles" ? "article" : "report";
            return total > 0 && user.permissions.includes(f + ".submit")
              ? <Link className="btn btn-outline" key={f} href={"/portal/" + f + "?status=revisions_requested,returned_formatting,minor_edits"}>View {label} revisions ({total})</Link> : null;
          })}
        </div>}
      </section>
    </div>
    {user.permissions.includes("research.submit") && <section className="workspace-panel">
      <div className="workspace-panel-header"><h2>Research pipeline</h2><Link href="/portal/research">My Research</Link></div>
      <dl className="workspace-pipeline">{["submitted", "desk_review", "in_review", "revisions_requested", "returned_formatting", "minor_edits", "awaiting_approval", "published"].map(status => <div key={status} data-attention={status === "revisions_requested"}>
        <dt>{STATUS_LABEL[status]}</dt><dd>{data.counts.filter(c => c.status === status && contentFamily(c.type) === "research").reduce((n, c) => n + c.count, 0)}</dd>
      </div>)}</dl>
    </section>}
    {canWrite && <section className="workspace-panel">
      <div className="workspace-panel-header"><h2>Recent activity</h2></div>
      {!data.activity.length ? <p className="workspace-empty">No activity yet. Your submission history will be shown here.</p> : <ol className="workspace-activity">{data.activity.map(e => <li key={e.id}>
        <Link href={contentPath({ id: e.submissionId, type: e.type })}>{(STATUS_LABEL[e.kind] || e.kind.replaceAll("_", " ")).replace(/^./, c => c.toUpperCase())}: {e.title}</Link>
        <small>{workspaceDate(e.at)}</small>
      </li>)}</ol>}
    </section>}
  </>;
}
