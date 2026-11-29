import {headers} from 'next/headers';
import {publicPlatformConfig} from '@/lib/platform-config';
import {ArrowRight,ClipboardCheck,FileText,ListChecks,PenLine,Send,UserPlus} from "lucide-react";
import {Card,PageHead,Tag} from "@/components/workspace/WorkspaceKit";
import {btn} from "@/components/ui";
import type {PortalReviewSummary} from "@psf/contracts";
import {ReviewerSummary} from "@/components/workspace/ReviewerSummary";
import {ResearchStatusBoard} from "@/components/workspace/ResearchStatusBoard";
import {researchBoardCounts} from "../../../../shared/research-dashboard";
import {OnboardingChecklist,type OnboardingData} from '@/components/workspace/OnboardingChecklist';
import {ContributorReadership,type ContributorReadershipData} from "@/components/workspace/ContributorReadership";
import { redirect } from "next/navigation";
import Link from "next/link";
import { requireWorkspaceUser, privateApi } from "@/lib/account-server";
import { contentPath, workspaceDate, STATUS_LABEL, contentFamily, IN_REVIEW_STATUSES } from "@/lib/workspace";
import { hasContributorWorkspace } from "@/lib/roles";

type WorkItem = { id: string; title: string; code: string; type: string; status: string; updatedAt: string };
type Overview = {
  reviewerSummary:PortalReviewSummary|null;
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
  const researchOn=(await publicPlatformConfig(await headers())).modules.research.enabled;
  const allowed=(permission:string)=>(!permission.startsWith('research.')||researchOn)&&user.permissions.includes(permission);
  const isReviewer=allowed('research.review'),canWrite=['articles.submit','reports.submit','research.submit'].some(allowed);
  if(!canWrite&&!isReviewer){
    const photographer=user.permissions.includes('gallery.submit');
    return <>
      <PageHead title="Overview" desc={'Welcome, '+user.name+'.'}/>
      <div className="grid gap-4 sm:grid-cols-2">
        {photographer&&<Card title="My contributions" desc="Upload photographs and follow their review status.">
          <Link prefetch={false} className={btn('primary','md','rounded-full')} href="/portal/contributions">Open my contributions<ArrowRight size={16} aria-hidden/></Link>
        </Card>}
        <Card title="Notifications" desc="Read updates about your work and account.">
          <Link prefetch={false} className={btn('secondary','md','rounded-full')} href="/portal/notifications">View notifications<ArrowRight size={16} aria-hidden/></Link>
        </Card>
        <Card title="Your account" desc="Manage your password and security settings.">
          <Link prefetch={false} className={btn('secondary','md','rounded-full')} href="/portal/account">Open account<ArrowRight size={16} aria-hidden/></Link>
        </Card>
      </div>
    </>;
  }
  const data=await privateApi<Overview>('/portal/overview');
  const onboarding=canWrite?await privateApi<OnboardingData>('/me/onboarding'):null;
  const readership=canWrite?await privateApi<ContributorReadershipData>("/portal/readership"):null;
  const visibleCounts=data.counts.filter(c=>allowed(contentFamily(c.type)+'.submit'));
  const visibleRevisions=data.revisions.filter(item=>allowed(contentFamily(item.type)+'.submit'));
  const count = (states: readonly string[]) => visibleCounts.filter(c => states.includes(c.status)).reduce((n, c) => n + c.count, 0);
  const revisionCount = count(["revisions_requested","returned_formatting","minor_edits"]);
  const activityItems=[...data.activity.map(e=>({id:'submission:'+e.id,title:e.title,kind:e.kind,at:e.at,href:contentPath({id:e.submissionId,type:e.type})})),...(data.reviewerSummary?.activity||[]).map(e=>({id:'review:'+e.id,title:e.title,kind:e.kind,at:e.at,href:'/portal/reviews/'+e.assignmentId}))].sort((a,b)=>b.at.localeCompare(a.at)||a.id.localeCompare(b.id)).slice(0,10);
  const activityLabel=(kind:string,review:boolean)=>review?({review_invite:'Review invitation received',review_accept:'Review assignment accepted',review_submit:'Review submitted'}[kind]||kind.replaceAll('_',' ')):(STATUS_LABEL[kind]||kind.replaceAll('_',' ')).replace(/^./,c=>c.toUpperCase());
  const activity = <div className="mt-7">
    <h3 className="font-semibold text-[15px]">Recent activity</h3>
    {activityItems.length ? <ol className="mt-3 space-y-3">{activityItems.map(item => <li key={item.id} className="flex gap-3 text-[14px]">
      <span className="mt-1.5 size-2 rounded-full bg-brand-500 shrink-0" aria-hidden />
      <span className="min-w-0"><Link prefetch={false} className="block font-medium text-ink-800 hover:underline wrap-anywhere" href={item.href}>{activityLabel(item.kind,item.id.startsWith('review:'))}: {item.title}</Link><span className="text-[12.5px] text-ink-500">{workspaceDate(item.at)}</span></span>
    </li>)}</ol> : <p className="mt-3 text-sm text-ink-600">No activity yet. Your submission and review history will appear here.</p>}
  </div>;
  const actionCount = data.assignments.length + revisionCount + data.coauthors.length;
  const actions = <Card title="Action needed" desc={actionCount ? actionCount + (actionCount === 1 ? " item" : " items") : undefined}>
    {actionCount === 0 ? <div className="rounded-2xl bg-canvas p-4"><p className="font-semibold">You’re up to date</p><p className="mt-1 text-sm text-ink-600">Editorial requests and review invitations will appear here.</p></div> : <ul className="space-y-3">
      {visibleRevisions.map(item => <li key={item.id}><Link prefetch={false} href={contentPath(item)} className="block rounded-2xl bg-attn-50 p-4 hover:ring-2 hover:ring-attn-700/20">
        <Tag tone="violet">Changes requested</Tag><p className="mt-2 font-semibold wrap-anywhere">{item.title}</p><p className="mt-0.5 text-[13px] text-ink-600">Updated {workspaceDate(item.updatedAt)}</p>
      </Link></li>)}
      {data.assignments.map(assignment => <li key={assignment.id}><Link prefetch={false} href={'/portal/reviews/'+assignment.id} className="block rounded-2xl bg-info-50 p-4 hover:ring-2 hover:ring-info-700/20">
        <Tag tone="blue">{assignment.status === 'invited' ? 'Review invitation' : 'Complete review'}</Tag>
        <p className="mt-2 font-semibold wrap-anywhere">{assignment.title}</p><p className="mt-0.5 text-[13px] text-ink-600">{assignment.code} · {assignment.dueAt ? 'Due '+workspaceDate(assignment.dueAt) : 'No deadline set'}</p>
        {assignment.dueAt && new Date(assignment.dueAt) < new Date() && <p className="mt-2 text-[13px] font-semibold text-danger-700">Overdue</p>}
      </Link></li>)}
      {data.coauthors.map(invite => <li key={invite.id} className="rounded-2xl bg-mint-100 p-4">
        <Tag tone="green">Co-author invite</Tag><p className="mt-2 font-semibold wrap-anywhere">{invite.title}</p><p className="mt-0.5 text-[13px] text-ink-600">Invited by {invite.author}</p>
        <Link prefetch={false} href={'/portal/coauthors/'+invite.id} className={btn("primary","sm","mt-3 min-h-11 rounded-full")}><UserPlus className="size-4" aria-hidden />Respond<span className="sr-only"> to co-author invitation for {invite.title}</span></Link>
      </li>)}
    </ul>}
    {user.permissions.includes('submission.own') && <Link prefetch={false} className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 hover:underline" href="/portal/coauthors">View co-authored work</Link>}
    {revisionCount > visibleRevisions.length && <div className="mt-3 space-y-2">
      <p className="text-sm text-ink-600">{revisionCount} pieces need revisions. Showing the oldest {visibleRevisions.length} above.</p>
      {(['articles','reports','research'] as const).map(family => {
        const total = data.counts.filter(c => ['revisions_requested','returned_formatting','minor_edits'].includes(c.status) && contentFamily(c.type) === family).reduce((n,c) => n+c.count,0);
        return total > 0 && allowed(family+'.submit') ? <Link prefetch={false} className={btn("secondary","sm","min-h-11 rounded-full")} key={family} href={'/portal/'+family+'?status=revisions_requested,returned_formatting,minor_edits'}>View {family} revisions ({total})</Link> : null;
      })}
    </div>}
    {activity}
  </Card>;
  const pipeline = allowed('research.submit') && <ResearchStatusBoard counts={researchBoardCounts(data.counts.filter(c => contentFamily(c.type) === 'research'))} />;
  const reviewBoard = data.reviewerSummary && <ResearchStatusBoard reviewer counts={data.reviewerSummary.pipeline} />;
  const actionsForUser = [
    {permission:'articles.submit',href:'/portal/articles/new',label:'Write article',shortLabel:'Article',Icon:PenLine},
    {permission:'reports.submit',href:'/portal/reports/new',label:'Write report',shortLabel:'Report',Icon:FileText},
    {permission:'research.submit',href:'/portal/research/new',label:'Submit research',shortLabel:'Paper',Icon:Send},
    {permission:'research.review',href:'/portal/reviews',label:'View reviews',shortLabel:'Reviews',Icon:ListChecks},
  ].filter(action => allowed(action.permission));
  const roles = user.platformRoles.length ? user.platformRoles.map(role => ({id:role.id,name:role.name})) : user.roles.filter(role => role !== 'reader').map(role => ({id:role,name:role.replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase())}));
  const nextReview = data.assignments.filter(assignment => assignment.status !== 'invited' && assignment.dueAt).sort((a,b) => a.dueAt!.localeCompare(b.dueAt!))[0];
  return <div className="space-y-5">
    <section className="relative overflow-hidden rounded-[28px] bg-brand-900 text-white p-6 sm:p-8">
      <div className="absolute -right-16 -top-20 size-72 rounded-full bg-mint-500/15" aria-hidden />
      <div className="absolute right-24 -bottom-24 size-56 rounded-full bg-white/5" aria-hidden />
      <div className="relative flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="min-w-0">
          <p className="text-mint-300 text-sm font-semibold">{new Intl.DateTimeFormat('en-GB',{dateStyle:'full',timeZone:'Asia/Karachi'}).format(new Date())}</p>
          <h1 tabIndex={-1} className="mt-1 font-serif text-[30px] sm:text-[40px] font-semibold tracking-[-0.02em] wrap-anywhere">Welcome back, {user.name.split(' ')[0]}.</h1>
          <div className="mt-3 flex flex-wrap gap-2">{roles.map(role => <span className="min-h-7 px-3 rounded-full bg-white/10 ring-1 ring-white/15 text-[13px] font-semibold grid place-items-center" key={role.id}>{role.name}</span>)}</div>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(84px,1fr))] gap-2 sm:flex sm:flex-wrap">
          {actionsForUser.map(({href,label,shortLabel,Icon},index) => <Link prefetch={false} key={href} href={href} aria-label={label} className={"h-12 px-3 sm:px-4 rounded-2xl font-semibold inline-flex items-center justify-center gap-2 text-sm " + (index === 0 ? "bg-white text-brand-900 hover:bg-mint-100" : "bg-white/10 ring-1 ring-white/20 hover:bg-white/15")}>
            <Icon className="size-4 shrink-0" aria-hidden />{shortLabel}
          </Link>)}
        </div>
      </div>
    </section>
    {onboarding && data.counts.length === 0 && <OnboardingChecklist initial={onboarding} />}
    {data.reviewerSummary && <ReviewerSummary data={data.reviewerSummary} />}
    {readership && isReviewer && <h2 className="portal-owned-heading">{allowed('research.submit') ? 'Your publications' : 'Your articles and reports'}</h2>}
    {readership ? <ContributorReadership data={readership} counts={{published:readership.items.length,review:count(IN_REVIEW_STATUSES),drafts:count(['draft']),changes:revisionCount,rejected:count(['rejected'])}} publishedLinks={(['articles','reports','research'] as const).filter(f => allowed(f+'.submit')).map(f => ({label:'View published '+f,href:'/portal/'+f+'?status=published'}))} pipeline={<>{pipeline}{reviewBoard}</>} actions={actions} /> : <>{reviewBoard}{actions}</>}
    {onboarding && data.counts.length > 0 && <OnboardingChecklist initial={onboarding} />}
    {nextReview && <Card><div className="flex flex-wrap items-center gap-4">
      <span className="size-11 rounded-2xl bg-mint-100 text-brand-800 grid place-items-center shrink-0"><ClipboardCheck className="size-5" aria-hidden /></span>
      <div className="flex-1 min-w-0"><p className="font-semibold">Review due {workspaceDate(nextReview.dueAt!)}</p><p className="text-[13.5px] text-ink-600 wrap-anywhere">{nextReview.title}</p></div>
      <Link prefetch={false} href={'/portal/reviews/'+nextReview.id} className={btn("secondary","sm","rounded-full min-h-11")}>Continue review<ArrowRight className="size-4" aria-hidden /></Link>
    </div></Card>}
  </div>;
}
