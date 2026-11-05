import {headers} from 'next/headers';
import {publicPlatformConfig} from '@/lib/platform-config';
import {FilePenLine,BookOpen,GraduationCap,ListChecks} from "lucide-react";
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
    if(user.permissions.includes('gallery.submit'))redirect('/portal/contributions');
    return <section className="workspace-panel"><h1>Your contributor workspace</h1><p>The research module is currently unavailable. Your account and retained submissions are preserved.</p><Link prefetch={false} className="btn btn-outline" href="/portal/account">Your account</Link></section>;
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
  const activity=<section className="workspace-panel portal-activity"><h2>Recent activity</h2>{!activityItems.length?<p className="workspace-empty">No activity yet. Your submission and review history will appear here.</p>:<ol className="workspace-activity">{activityItems.map(e=><li key={e.id}><Link href={e.href}>{activityLabel(e.kind,e.id.startsWith('review:'))}: {e.title}</Link><small>{workspaceDate(e.at)}</small></li>)}</ol>}</section>;
  const actions=<section className="workspace-panel portal-action-needed"><h2>Action needed</h2>{!data.assignments.length&&!revisionCount&&!data.coauthors.length?<div className="workspace-empty"><h3>You’re up to date</h3><p>Editorial requests and review invitations will appear here.</p></div>:<ul className="workspace-activity" role="list">
   {data.coauthors.map(a=><li key={a.id}><Link href={'/portal/coauthors/'+a.id}>Co-author invitation: {a.title}</Link><small>Invited by {a.author}</small></li>)}
   {data.assignments.map(a=><li key={a.id}><Link href={'/portal/reviews/'+a.id}>{a.status==='invited'?'Review invitation':'Complete review'}: {a.title}</Link><small>{a.code} · {a.dueAt?'Due '+workspaceDate(a.dueAt):'No deadline set'}</small>{a.dueAt&&new Date(a.dueAt)<new Date()&&<small className="text-danger">Overdue</small>}</li>)}
   {visibleRevisions.map(i=><li key={i.id}><Link href={contentPath(i)}>{i.title}</Link><small>Revisions requested</small></li>)}
  </ul>}{user.permissions.includes('submission.own')&&<Link className="text-link" href="/portal/coauthors">View co-authored work</Link>}{revisionCount>visibleRevisions.length&&<div className="workspace-task-links"><p>{revisionCount} pieces need revisions. Showing the oldest {visibleRevisions.length} above.</p>{(['articles','reports','research'] as const).map(f=>{const total=data.counts.filter(c=>['revisions_requested','returned_formatting','minor_edits'].includes(c.status)&&contentFamily(c.type)===f).reduce((n,c)=>n+c.count,0);return total>0&&allowed(f+'.submit')?<Link className="btn btn-outline" key={f} href={'/portal/'+f+'?status=revisions_requested,returned_formatting,minor_edits'}>View {f} revisions ({total})</Link>:null;})}</div>}</section>;
  const pipeline=allowed('research.submit')&&<ResearchStatusBoard counts={researchBoardCounts(data.counts.filter(c=>contentFamily(c.type)==='research'))}/>;
  const reviewBoard=data.reviewerSummary&&<ResearchStatusBoard reviewer counts={data.reviewerSummary.pipeline}/>;
  return <div className="portal-overview">
   <div className="workspace-heading"><div><p className="portal-welcome-date">{new Intl.DateTimeFormat('en-GB',{dateStyle:'full',timeZone:'Asia/Karachi'}).format(new Date())}</p><h1 tabIndex={-1}>Welcome back, {user.name.split(' ')[0]}.</h1><div className="workspace-badges">{user.platformRoles.length?user.platformRoles.map(r=><span className="workspace-badge" key={r.id}>{r.name}</span>):user.roles.filter(r=>r!=='reader').map(r=><span className="workspace-badge" key={r}>{r.replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase())}</span>)}</div></div><div className="btn-row portal-welcome-actions">
    {[{permission:'articles.submit',href:'/portal/articles/new',label:'Write article',shortLabel:'Article',Icon:FilePenLine},{permission:'reports.submit',href:'/portal/reports/new',label:'Write report',shortLabel:'Report',Icon:BookOpen},{permission:'research.submit',href:'/portal/research/new',label:'Submit research',shortLabel:'Paper',Icon:GraduationCap}].filter(action=>allowed(action.permission)).map(({href,label,shortLabel,Icon},index)=><Link key={href} aria-label={label} className={'btn '+(index?'btn-outline':'btn-primary')} href={href}><Icon size={16} aria-hidden/>{shortLabel}</Link>)}{isReviewer&&<Link className="btn btn-outline" href="/portal/reviews" aria-label="View reviews"><ListChecks size={16} aria-hidden/>Reviews</Link>}
   </div></div>
   {onboarding&&<OnboardingChecklist initial={onboarding}/>}
   {data.reviewerSummary&&<ReviewerSummary data={data.reviewerSummary}/>}
   {readership&&isReviewer&&<h2 className="portal-owned-heading">{allowed('research.submit')?'Your publications':'Your articles and reports'}</h2>}
   {readership?<ContributorReadership data={readership} counts={{published:readership.items.length,review:count(IN_REVIEW_STATUSES),drafts:count(['draft']),changes:revisionCount,rejected:count(['rejected'])}} publishedLinks={(['articles','reports','research'] as const).filter(f=>allowed(f+'.submit')).map(f=>({label:'View published '+f,href:'/portal/'+f+'?status=published'}))} pipeline={<>{pipeline}{reviewBoard}</>} actions={actions} activity={activity}/>:<>{reviewBoard}<div className="portal-action-columns">{actions}{activity}</div></>}
  </div>;
}
