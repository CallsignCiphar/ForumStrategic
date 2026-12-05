import {Check,Clock,MessageSquareText,RotateCcw,CircleCheck,CircleX} from 'lucide-react';
import clsx from 'clsx';
import type {ApplicationRecord,ApplicationInfoRequest} from '@/lib/applications';
import {workspaceDate} from '@/lib/workspace';
/** Only recorded times and state are shown; no estimated review deadline is invented. */
export function ApplicationStatusTimeline({item,questions=[],compact=false}:{item:ApplicationRecord;questions?:ApplicationInfoRequest[];compact?:boolean}){
 if(!item.submittedAt||!['pending','info_requested','returned','approved','temporarily_rejected','permanently_rejected','withdrawn'].includes(item.status))return null;
 const open=questions.find(q=>!q.repliedAt&&!q.closedAt),decided=['approved','temporarily_rejected','permanently_rejected'].includes(item.status),middle=item.status==='info_requested'?{icon:MessageSquareText,title:'More information requested',text:open?workspaceDate(open.askedAt):'Read the application team’s question below.'}:item.status==='returned'?{icon:RotateCcw,title:'Changes requested',text:item.decidedAt?workspaceDate(item.decidedAt):'Update your details before resubmitting.'}:item.status==='withdrawn'?{icon:RotateCcw,title:'Application withdrawn',text:'You can edit it before resubmitting.'}:{icon:Clock,title:decided?'Reviewed':'Under review',text:decided?'Review completed.':'Your application is under review'};
 const last=item.status==='approved'?{icon:CircleCheck,title:'Approved',text:item.decidedAt?workspaceDate(item.decidedAt):'Your contributor access is ready.'}:item.status==='temporarily_rejected'?{icon:CircleX,title:'Not accepted this time',text:item.decidedAt?workspaceDate(item.decidedAt):'Read the feedback and reapplication date below.'}:item.status==='permanently_rejected'?{icon:CircleX,title:'Not accepted',text:item.decidedAt?workspaceDate(item.decidedAt):'Read the decision below.'}:{icon:CircleCheck,title:'Decision',text:'We will email you'};
 const rejected=['temporarily_rejected','permanently_rejected'].includes(item.status);
 const steps=[{icon:Check,title:'Application submitted',text:workspaceDate(item.submittedAt)},middle,last];
 return <section className="workspace-panel application-panel application-timeline-panel"><h2 className={compact?'sr-only':undefined}>Application progress</h2>
  <ol className="relative" role="list">{steps.map((step,index)=>{
   const active=index===(decided?2:1),complete=index===0||decided&&(index===1||!rejected);
   return <li key={step.title} aria-current={active?'step':undefined} className="relative flex gap-4 pb-6 last:pb-0">
    {index<steps.length-1&&<span className={clsx('absolute left-[19px] top-10 bottom-0 w-0.5',complete?'bg-brand-600':'bg-line')} aria-hidden />}
    <span className={clsx('relative z-10 size-10 shrink-0 rounded-full grid place-items-center',rejected&&index===2?'bg-danger-50 text-danger-700':complete?'bg-brand-700 text-white':active?'bg-mint-100 text-brand-800 ring-4 ring-mint-100/60':'bg-white ring-1 ring-line-strong text-ink-600')}>
      {active||complete||rejected&&index===2?<step.icon className="size-5" aria-hidden />:<span className="size-2 rounded-full bg-ink-300" aria-hidden />}
    </span>
    <div className="min-w-0 pt-1.5"><h3 className="font-semibold">{step.title}</h3><p className="text-sm text-ink-600 wrap-anywhere">{step.text}</p></div>
   </li>;
  })}</ol>
 </section>;
}
