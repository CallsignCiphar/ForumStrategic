'use client';

import {BookOpenText, Check, Download, FileText, X} from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {useEffect, useRef, useState} from 'react';
import {useRouter} from 'next/navigation';
import type {ReviewListingRow} from '@psf/contracts';
import {accountApi} from '@/lib/auth-client';
import {btn} from '@/components/ui';
import {inputCls} from '@/components/form';
import {WorkspaceDialog} from './WorkspaceDialog';
import type {ReviewData} from './ReviewWorkspace';

const Manuscript = dynamic(() => import('./Manuscript').then(module => module.Manuscript));
const declineReasons = [['unavailable','Not enough time'],['expertise','Outside my expertise'],['conflict','Conflict of interest'],['other','Other']] as const;
type Panel = 'read' | 'accept' | 'decline';

export function ReviewerAssignmentActions({review}: {review: ReviewListingRow}) {
  const router = useRouter();
  const [panel,setPanel] = useState<Panel | null>(null);
  const [detail,setDetail] = useState<ReviewData | null>(null);
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [reason,setReason] = useState('unavailable');
  const trigger = useRef<HTMLElement | null>(null);
  const endpoint = '/reviews/' + review.id;
  const href = '/portal' + endpoint;
  const invited = review.status === 'invited' && review.availability.canRespond;
  const editing = review.status === 'accepted' && review.availability.canRespond;

  useEffect(() => {
    if (panel !== 'read') return;
    const controller = new AbortController();
    accountApi<ReviewData>(endpoint,'GET',undefined,controller.signal)
      .then(value => { if (!controller.signal.aborted) setDetail(value); })
      .catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [endpoint,panel]);

  function open(next: Panel, button: HTMLElement) {
    trigger.current = button;
    setError('');
    setDetail(null);
    setReason('unavailable');
    setPanel(next);
  }
  async function decide(form: HTMLFormElement) {
    if (busy || (panel !== 'accept' && panel !== 'decline')) return;
    const fields = new FormData(form);
    setBusy(true);
    setError('');
    try {
      await accountApi(endpoint,'POST',panel === 'accept'
        ? {action:'accept',declaration:fields.has('declaration')}
        : {action:'decline',reason,note:fields.get('note'),suggestedReviewer:fields.get('suggestedReviewer')});
      setPanel(null);
      router.refresh();
    } catch(error) { setError((error as Error).message); }
    finally { setBusy(false); }
  }
  const paper = detail?.submission;
  return <div className="flex flex-wrap gap-2 shrink-0">
    <button type="button" className={btn('secondary','sm','rounded-full')} onClick={e => open('read',e.currentTarget)}><BookOpenText className="size-4" aria-hidden/>Read full paper<span className="sr-only"> · {review.submission.code}</span></button>
    {invited && <>
      <button type="button" className={btn('primary','sm','rounded-full')} onClick={e => open('accept',e.currentTarget)}><Check className="size-4" aria-hidden/>Accept</button>
      <button type="button" className="h-9 px-3.5 rounded-full text-[13px] font-semibold text-danger-700 hover:bg-danger-50 inline-flex items-center gap-1.5" onClick={e => open('decline',e.currentTarget)}><X className="size-4" aria-hidden/>Decline</button>
    </>}
    {editing && <Link prefetch={false} href={href} className={btn('primary','sm','rounded-full')}>Write review</Link>}
    {!invited && !editing && <Link prefetch={false} href={href} className={btn('ghost','sm','rounded-full')}>{review.status === 'submitted' ? 'View my review' : 'View saved review'}</Link>}
    {panel === 'read' && <WorkspaceDialog showClose={false} title={review.submission.title} className="review-paper-drawer" trigger={trigger.current} onClose={() => setPanel(null)}>
      <div className="flex items-start justify-between gap-4 px-5 sm:px-8 py-5 border-b border-line">
        <div className="min-w-0"><p className="font-mono text-[12.5px] text-ink-500">{review.submission.code} · Round {review.round} · {review.submission.type}</p><h2 className="mt-1 font-serif text-[24px] leading-tight font-semibold wrap-anywhere">{review.submission.title}</h2>
        {paper?.author && <p className="mt-1 text-[13.5px] text-ink-600">{[paper.author.name,paper.author.institution].filter(Boolean).join(', ')}</p>}</div>
        <button type="button" data-dialog-cancel aria-label="Close" className="size-10 shrink-0 grid place-items-center rounded-full hover:bg-canvas" onClick={() => setPanel(null)}><X className="size-5" aria-hidden/></button>
      </div>
      <div className="flex-1 overflow-y-auto px-5 sm:px-8 py-6 font-serif text-[17.5px] leading-[1.75] text-ink-800 space-y-6">
        {error ? <p role="alert">{error}</p> : !paper ? <p role="status">Loading paper…</p> : <>
          {paper.abstract && <section className="rounded-2xl bg-canvas p-5 font-sans text-[15px] leading-relaxed"><h3 className="eyebrow text-brand-700 mb-2">Abstract</h3>{paper.abstract}</section>}
          <Manuscript doc={paper.doc} body={paper.body}/>
        </>}
      </div>
      <footer className="shrink-0 px-5 sm:px-8 py-4 border-t border-line flex flex-wrap gap-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {paper?.files.filter(file => file.url).map(file => <a key={file.id} href={file.url!} className={btn(file.purpose === 'research_manuscript'?'secondary':'ghost','md','rounded-full')}>{file.purpose === 'research_manuscript' ? <><Download className="size-4" aria-hidden/>Download manuscript</> : <><FileText className="size-4" aria-hidden/>{file.name}</>}</a>)}
        {editing && <Link prefetch={false} href={href} className={btn('primary','md','rounded-full ml-auto')}>Write review</Link>}
        {invited && detail?.review.availability?.canRespond && <button type="button" className={btn('primary','md','rounded-full ml-auto')} onClick={() => { setError(''); setPanel('accept'); }}><Check className="size-4" aria-hidden/>Accept review</button>}
      </footer>
    </WorkspaceDialog>}
    {(panel === 'accept' || panel === 'decline') && <WorkspaceDialog title={panel === 'accept'?'Accept this review?':'Decline this review?'} className="review-decision-dialog" trigger={trigger.current} onClose={() => { if (!busy) setPanel(null); }}>
      <form className="px-6 pb-6" onSubmit={event => { event.preventDefault(); void decide(event.currentTarget); }}>
        <p className="text-[14.5px] text-ink-600">{review.submission.title}</p>
        {panel === 'accept' ? <label className="mt-4 flex items-start gap-2 text-sm"><input type="checkbox" name="declaration" required/>I have no conflict of interest with this paper.</label> : <>
          <fieldset className="mt-4 flex flex-wrap gap-2"><legend className="sr-only">Reason for declining</legend>{declineReasons.map(([value,label]) => <label key={value} className={'h-10 px-3.5 rounded-xl text-sm font-semibold inline-flex items-center cursor-pointer ring-1 focus-within:ring-2 '+(value===reason?'bg-brand-800 text-white ring-brand-800':'ring-line-strong')}><input className="sr-only" type="radio" name="reason" checked={value===reason} onChange={() => setReason(value)}/>{label}</label>)}</fieldset>
          <label className="mt-4 block text-sm font-semibold text-ink-800">Reason for the editor<textarea required minLength={5} maxLength={1000} name="note" className={inputCls+' mt-2 min-h-20'}/></label>
          <label className="mt-4 block text-sm font-semibold text-ink-800">Suggest another reviewer <span className="font-normal text-ink-500">(optional)</span><input name="suggestedReviewer" maxLength={300} placeholder="Name and email" className={inputCls+' mt-2'}/></label>
        </>}
        {error && <p className="mt-3 text-danger-700" role="alert">{error}</p>}
        <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <button data-dialog-cancel type="button" disabled={busy} className={btn('secondary','md','rounded-full')} onClick={() => setPanel(null)}>Cancel</button>
          <button type="submit" disabled={busy} className={'h-11 px-6 rounded-full font-semibold text-white '+(panel==='decline'?'bg-danger-700':'bg-brand-800')}>{busy?'Saving…':panel==='decline'?'Decline':'Accept'}</button>
        </div>
      </form>
    </WorkspaceDialog>}
  </div>;
}
