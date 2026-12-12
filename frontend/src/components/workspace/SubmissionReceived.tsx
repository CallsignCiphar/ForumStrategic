'use client';
import Link from 'next/link';
import {ArrowLeft,Eye} from 'lucide-react';
import {btn} from '@/components/ui';
import {SubmissionReceiptPanel} from './SubmissionReceiptPanel';
import {useEffect,useRef} from 'react';
import type {Family,Submission} from '@/lib/submissions';
export type SubmissionReceipt=Pick<Submission,'id'|'code'|'title'|'reviewModel'>&{events:{kind:string;at:string}[]};
/** Confirmation after submitting, in the supplied portal's layout. Timings match the receipt email. */
export function SubmissionReceived({item,family,email}:{item:SubmissionReceipt;family:Family;email:string}){
 const heading=useRef<HTMLHeadingElement>(null),revised=item.events.some(event=>event.kind==='resubmitted'),noun=family==='research'?'paper':family==='reports'?'report':'article',label=family==='research'?'Research':family==='reports'?'Reports':'Articles';
 useEffect(()=>{heading.current?.focus({preventScroll:true});},[]);
 const researchSteps=[
  {title:'Screening',description:'Editors check scope and format within 7 days.'},
  {title:'Peer review',description:item.reviewModel==='legacy_double_blind'?'Independent reviewers assess the paper without seeing your identity.':'An academic reviewer and a PSF reviewer assess the paper.'},
  {title:'Decision',description:'You find the editor decision and reviewer comments in My Research, and by email if submission emails are on.'},
 ];
 const editorialSteps=[
  {title:'Editorial review',description:'An editor checks it, usually within 7 days.'},
  {title:'Decision',description:'The editor approves it, requests changes or declines it, with a note.'},
  {title:'Publication',description:`Approved ${noun}s go live straight away or at a scheduled time.`},
 ];
 const base='/portal/'+family;
 return <SubmissionReceiptPanel headingRef={heading} title={revised?'Revision submitted':family==='research'?'Paper submitted':family==='reports'?'Report submitted for review':'Article submitted for review'}
  description={family==='research'?<>Thank you. We have received <strong className="text-ink-900">{item.title}</strong>. A confirmation goes to <strong className="text-ink-900 wrap-anywhere">{email}</strong> if submission emails are on.</>:<>Thank you. Our editors will review &ldquo;{item.title}&rdquo; and let you know when there is a decision.</>}
  reference={family==='research'?item.code:undefined} steps={family==='research'?researchSteps:editorialSteps}
  actions={<>
   <Link prefetch={false} className={btn('primary','lg','rounded-full')} href={base+'/'+item.id}><Eye className="size-4 shrink-0" aria-hidden />View submission</Link>
   <Link prefetch={false} className={btn('secondary','lg','rounded-full')} href={base}><ArrowLeft className="size-4 shrink-0" aria-hidden />Back to My {label}</Link>
  </>}/>;
}
