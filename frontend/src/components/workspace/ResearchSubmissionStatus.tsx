import Link from 'next/link';
import {Check,ExternalLink,GraduationCap} from 'lucide-react';
import {api} from '@/lib/api';
import type {Submission} from '@/lib/submissions';
import {workspaceDate,STATUS_LABEL} from '@/lib/workspace';
import {StatusBadge} from './StatusBadge';
import {ReviewFeedback} from './ReviewFeedback';
import {VersionHistory} from './VersionHistory';
import {PrivateFileList} from './PrivateFileField';
import {Manuscript} from './Manuscript';
import {SubmissionActions} from './SubmissionActions';
import {PageHead} from './WorkspaceKit';
import {btn} from '@/components/ui';

const EDITABLE=new Set(['draft','revisions_requested','returned_formatting','minor_edits']);
const DECISIONS=new Set(['revisions_requested','returned_formatting','minor_edits','rejected','approved','awaiting_approval','closed','declined']);
const guidance:Record<string,string>={
 draft:'Your paper is a private draft. Complete the manuscript, files and declarations before submitting it.',
 submitted:'Your manuscript has been received. The editorial team will check its scope, format and required files.',
 desk_review:'Your paper is in editorial screening. The manuscript is locked while the editors check it.',
 in_review:'Your paper is under peer review. Reviewer identities remain confidential and the submitted manuscript is locked.',
 editor_decision:'The reviews have been returned. The editorial team is considering the next decision.',
 revisions_requested:'Revisions requested. Read the feedback below and include a response when you resubmit. Editing is unlocked.',
 returned_formatting:'Formatting changes requested. Read the editorial note and update your manuscript or files before resubmitting.',
 minor_edits:'Final minor edits requested. Address the editorial comments before resubmitting your paper.',
 awaiting_approval:'Your paper is awaiting final editorial approval. The submitted manuscript remains locked.',
 approved:'Your paper has been approved. Publication details will appear here when they are confirmed.',
 scheduled:'Your paper has been scheduled for publication. It remains private until the publication time.',
 published:'Your paper is published. Use its public link to read and share the published version.',
 rejected:'The editorial decision is recorded below. Your manuscript and its editorial history remain available here.',
 withdrawn:'This paper has been withdrawn. Its editorial history is retained. A new submission requires a separate draft.',
 retracted:'This paper has been retracted. The published record and the retraction notice remain available.',
 deleted:'This paper is in Deleted. Its recovery period is recorded in your submission history.',
 removed_ban:'This record is retained read-only.',
};

/** All inputs are the author-only projection from the protected submission endpoint. */
export async function ResearchSubmissionStatus({item:s,initialAction,canSubmit}:{item:Submission;initialAction?:string;canSubmit:boolean}){
 const categories=s.details.researchCategory?await api.taxonomy().then(t=>t.researchCategories).catch(()=>[]):[];
 const categoryName=categories.find(c=>c.path.split('/category/')[1]===s.details.researchCategory)?.name;
 const editable=canSubmit&&EDITABLE.has(s.status),latest=s.versions[0],decisions=s.events.filter(e=>DECISIONS.has(e.kind)&&!!e.note);
 const rounds=new Map<number,Submission['reviews']>();
 for(const review of s.reviews){const round=review.round||1;rounds.set(round,[...(rounds.get(round)||[]),review]);}
 const publicPath=s.published?.status==='published'&&['published','retracted'].includes(s.status)?'/research/'+s.published.slug:null;
 const terminal=['deleted','removed_ban','withdrawn','rejected','closed','declined','retracted'].includes(s.status);
 const stages=[{label:'Submitted',states:['submitted']},{label:'Screening',states:['desk_review']},{label:'Under review',states:['in_review','editor_decision']},{label:'Revisions',states:['revisions_requested','returned_formatting','minor_edits']},{label:'Final approval',states:['awaiting_approval','approved','scheduled']},{label:'Published',states:['published','retracted']}];
 const activeStage=stages.findIndex(stage=>stage.states.includes(s.status));
 return <div className="research-status">
  <PageHead title={s.title} crumbs={[{label:'My Research',href:'/portal/research'},{label:s.code}]} badge={<StatusBadge status={s.status}/>} desc={(s.details.paperType||s.type)+' · Version '+s.currentVersion} />
  {publicPath&&s.status==='published' ? <section className="flex flex-wrap items-center gap-4 rounded-[22px] bg-brand-900 p-5 sm:p-6 text-white shadow-soft" aria-label="Current research status">
   <span className="size-11 shrink-0 rounded-xl bg-white/10 text-mint-300 grid place-items-center"><GraduationCap className="size-6" aria-hidden /></span>
   <div className="min-w-0 flex-1"><h2 className="text-[17px] font-semibold">Published research</h2><p className="mt-1 text-sm text-white/80">{Number(s.published?.reads||0).toLocaleString('en-GB')} measured reads</p></div>
   <Link prefetch={false} href={publicPath} className={btn('light','md','rounded-full')}>Read published research<ExternalLink className="size-4" aria-hidden /></Link>
  </section> : <section className="submission-state-notice" aria-label="Current research status"><p>{!canSubmit?'You can read your retained manuscript and editorial history. Your current role does not allow editing or new submissions in this section.':guidance[s.status]||'Your current editorial status is shown above.'}</p>{s.status==='scheduled'&&s.published?.scheduledAt&&<p>Scheduled for {workspaceDate(s.published.scheduledAt)}.</p>}{s.published?.retraction&&<p className="preserve-lines">{s.published.retraction.text}</p>}{['revisions_requested','returned_formatting','minor_edits'].includes(s.status)&&decisions.at(-1)?.note&&<p className="preserve-lines">{decisions.at(-1)!.note}</p>}{publicPath&&<p><Link href={publicPath}>Read the retained paper</Link> · {Number(s.published?.reads||0).toLocaleString('en-GB')} measured reads</p>}</section>}

  {activeStage>=0&&<ol className="mt-5 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2 rounded-[22px] bg-white p-4 shadow-soft" aria-label="Publication stages">{stages.map((stage,index)=><li key={stage.label} aria-current={index===activeStage?'step':undefined} className={'flex min-w-0 items-center gap-2 rounded-xl p-2 text-[13px] font-semibold '+(index<=activeStage?'bg-mint-100 text-brand-800':'bg-canvas text-ink-600')}><span className={'grid size-6 shrink-0 place-items-center rounded-full '+(index<activeStage?'bg-brand-700 text-white':index===activeStage?'bg-white text-brand-800':'bg-white text-ink-600')} aria-hidden>{index<activeStage?<Check className="size-3.5"/>:index+1}</span>{stage.label}</li>)}</ol>}
  <div className="research-status-grid"><div className="research-status-main">
  {(s.reviews.length>0||decisions.length>0)&&<section className="workspace-panel research-status-decisions"><h2>Decision letters and review feedback</h2>{[...rounds].sort(([a],[b])=>b-a).map(([round,reviews])=><section key={round}><h3>Round {round}</h3>{[...reviews].sort((a,b)=>(a.label||"").localeCompare(b.label||"","en-GB",{numeric:true})).map((review,index)=><article key={index}><div className="research-feedback-heading"><h4>{review.label||'Anonymous reviewer'}</h4><time dateTime={review.submittedAt}>{workspaceDate(review.submittedAt)}</time></div>{review.recommendation&&<p className="research-feedback-recommendation">Recommendation: {STATUS_LABEL[review.recommendation]||review.recommendation.replaceAll('_',' ')}</p>}<ReviewFeedback body={review.commentsToAuthor} doc={review.commentsDoc} comments={review.passageComments}/>{review.annotatedFileId&&<PrivateFileList ids={[review.annotatedFileId]}/>}</article>)}</section>)}{decisions.length>0&&<section><h3>Editorial decisions</h3>{[...decisions].reverse().map((event,index)=><article key={index}><div className="research-feedback-heading"><h4>{STATUS_LABEL[event.kind]||event.kind.replaceAll('_',' ')}</h4><time dateTime={event.at}>{workspaceDate(event.at)}</time></div><p className="preserve-lines">{event.note}</p></article>)}</section>}</section>}
  <details className="workspace-panel research-saved-manuscript"><summary>Read saved manuscript</summary><section><h2>Abstract</h2><p className="preserve-lines">{s.abstract||'No abstract yet.'}</p></section>{latest&&<section><h2>Manuscript · Version {latest.version}</h2><Manuscript doc={latest.doc} body={latest.body}/></section>}</details>

  <section className="workspace-panel research-next-steps"><h2>Next steps</h2><p>{!canSubmit?'You can continue reading the saved record. Your current role does not allow editing or new submissions in this section.':guidance[s.status]||'Follow the current editorial status above.'}</p><div className="btn-row">{editable&&<Link className="btn btn-primary" href={'/portal/research/'+s.id+'/edit'}>{s.status==='draft'?'Continue editing':'Revise and resubmit'}</Link>}{publicPath&&<Link className="btn btn-outline" href={publicPath}>Read published research</Link>}{canSubmit&&publicPath&&s.status!=='retracted'&&<Link className="btn btn-outline" href={'/portal/publications/'+s.published!.id+'/updates'}>Request an update</Link>}</div><SubmissionActions embedded item={s} family="research" initialAction={initialAction} canDuplicate={canSubmit}/></section>
  </div><aside className="research-status-aside" aria-label="Paper details and history">
   <section className="workspace-panel research-paper-details"><h2>Details</h2><dl><div><dt>Type</dt><dd>{s.details.paperType||s.type}</dd></div>{s.details.researchCategory&&<div><dt>Category</dt><dd>{categoryName||'Previous category unavailable'}</dd></div>}<div><dt>Submitted</dt><dd>{s.submittedAt?workspaceDate(s.submittedAt):'Not submitted'}</dd></div><div><dt>Version</dt><dd>{s.currentVersion}</dd></div><div><dt>Reference</dt><dd>{s.code}</dd></div></dl></section>
  <section className="workspace-panel research-status-versions"><h2>Saved versions and files</h2><p>Open a version to read it and inspect its attached files. Draft saves and submitted versions are retained.</p><VersionHistory embedded id={s.id} revision={s.editRevision} currentVersion={s.currentVersion} versions={s.versions} canRestore={editable&&!s.published}/></section>
  <section className="workspace-panel research-status-timeline"><h2>Status timeline</h2><ol role="list">{s.events.length?s.events.map((event,index)=><li key={index}><div><h3>{STATUS_LABEL[event.kind]||event.kind.replaceAll('_',' ')}</h3>{event.note&&<p className="preserve-lines">{event.note}</p>}</div><time dateTime={event.at}>{workspaceDate(event.at)}</time></li>):<li><div><h3>Draft created</h3><p>Your paper has not been submitted.</p></div><time dateTime={s.createdAt}>{workspaceDate(s.createdAt)}</time></li>}{!terminal&&!s.events.some(e=>['approved','published'].includes(e.kind))&&<li className="research-timeline-pending"><div><h3>Final approval</h3><p>After peer review and editorial assessment.</p></div><span>Pending</span></li>}{!terminal&&!s.published?.publishedAt&&<li className="research-timeline-pending"><div><h3>Published</h3><p>A publication date has not been confirmed.</p></div><span>Pending</span></li>}</ol></section>
  </aside></div>
 </div>;
}
