'use client';
import Link from 'next/link';
import {ArrowLeft,Eye,Plus} from 'lucide-react';
import {btn} from '@/components/ui';
import {SubmissionReceiptPanel} from './SubmissionReceiptPanel';
import {useEffect,useRef} from 'react';
import type {Family,Submission} from '@/lib/submissions';
import {workspaceDate} from '@/lib/workspace';
import {StatusBadge} from './StatusBadge';
export type SubmissionReceipt=Pick<Submission,'id'|'code'|'type'|'title'|'status'|'createdAt'|'submittedAt'|'reviewModel'>&{details:{paperType?:string};events:{kind:string;at:string}[]};
export function SubmissionReceived({item,family,topic,category,canWrite}:{item:SubmissionReceipt;family:Family;topic:string;category:string|null;canWrite:boolean}){
 const heading=useRef<HTMLHeadingElement>(null),revised=item.events.some(event=>event.kind==='resubmitted'),at=[...item.events].reverse().find(event=>event.kind===(revised?'resubmitted':'submitted'))?.at||item.submittedAt||item.createdAt,noun=family==='research'?'paper':family==='reports'?'report':'article',label=family==='research'?'Research':family==='reports'?'Reports':'Articles';
 useEffect(()=>{heading.current?.focus({preventScroll:true});},[]);
 const researchSteps = [
  {title:'Editorial screening',description:item.reviewModel==='legacy_double_blind'?'Editors check scope, anonymisation, formatting and basic quality.':'Editors check scope, formatting and basic quality.'},
  {title:item.reviewModel==='legacy_double_blind'?'Double-blind peer review':'Peer review',description:item.reviewModel==='academic_psf'?'One academic reviewer and one PSF reviewer assess your paper. They can see your author details; their identities remain confidential to you.':item.reviewModel==='legacy_double_blind'?'Independent reviewers assess your paper without seeing your identity.':'Independent reviewers assess your paper under its recorded confidentiality rules.'},
  {title:'Decision and revisions',description:'Follow the decision and requested changes in your portal. Respond to each review point when you revise.'},
  {title:'Final approval and publication',description:'An editor gives final approval before publication.'},
 ];
 const editorialSteps = [
  {title:'Editorial review',description:'An editor reviews your '+noun+'.'},
  {title:'Decision',description:'Find the editorial decision and requested changes in your portal.'},
  {title:'Publication',description:family==='reports'?'Your report number is assigned at publication.':'Approved articles go live when they are published.'},
 ];
 const base='/portal/'+family;
 return <SubmissionReceiptPanel headingRef={heading} title={revised?'Your revision has been submitted.':family==='research'?'Paper submitted':family==='reports'?'Report submitted for review':'Article submitted for review'} description={<>Your {noun}, <strong>{item.title}</strong>, is with the editorial team. Your saved submission is locked while it is in review.</>} reference={item.code} steps={family==='research'?researchSteps:editorialSteps}
  actions={<>
   <Link prefetch={false} className={btn('primary','lg','rounded-full')} href={base+'/'+item.id}><Eye className="size-4" aria-hidden />View submission</Link>
   <Link prefetch={false} className={btn('secondary','lg','rounded-full')} href={base}><ArrowLeft className="size-4" aria-hidden />Back to My {label}</Link>
   {canWrite&&<Link prefetch={false} className={btn('ghost','lg','rounded-full')} href={base+'/new'}><Plus className="size-4" aria-hidden />{family==='research'?'Submit another paper':'Write another'}</Link>}
  </>}>
  <dl className="mt-5 flex flex-wrap justify-center items-center gap-x-4 gap-y-2 text-sm text-ink-600">
   <div><dt className="sr-only">Status</dt><dd><StatusBadge status={item.status}/></dd></div>
   <div><dt className="sr-only">Submission type</dt><dd>{family==='research'?item.details.paperType||item.type:item.type}</dd></div>
   <div><dt className="sr-only">Topic</dt><dd>{topic||'Not specified'}</dd></div>
   {category&&<div><dt className="sr-only">{family==='reports'?'Report':'Research'} category</dt><dd>{category}</dd></div>}
   <div><dt className="sr-only">{revised?'Revision submitted':'Submitted'}</dt><dd><time dateTime={at}>{workspaceDate(at)}</time></dd></div>
  </dl>
 </SubmissionReceiptPanel>;
}
