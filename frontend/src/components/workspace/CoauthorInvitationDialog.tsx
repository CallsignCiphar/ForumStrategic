'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useEffect,useRef,useState} from 'react';
import {UserPlus} from 'lucide-react';
import {accountApi,AccountError} from '@/lib/auth-client';
import {respondToCoauthorInvitation} from '@/lib/coauthor-decision';
import {btn} from '@/components/ui';
import type {CoauthorRequest} from './Coauthors';
import {WorkspaceDialog} from './WorkspaceDialog';

export function CoauthorInvitationDialog({invitation}:{invitation:{id:string;title:string;author:string}}) {
  const router=useRouter(),trigger=useRef<HTMLButtonElement>(null);
  const [open,setOpen]=useState(false),[detail,setDetail]=useState<CoauthorRequest|null>(null);
  const [checked,setChecked]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const href='/portal/coauthors/'+invitation.id;
  useEffect(()=>{
    if(!open)return;
    const abort=new AbortController();
    accountApi<CoauthorRequest>('/me/coauthors/'+invitation.id,'GET',undefined,abort.signal)
      .then(response=>{if(!abort.signal.aborted)setDetail(response);})
      .catch(cause=>{if(!abort.signal.aborted)setError(cause.message);});
    return ()=>abort.abort();
  },[invitation.id,open]);
  const canRespond=!!detail&&detail.model!=='add_and_notify'&&detail.editable&&detail.status==='pending';
  async function decide(action:'accept'|'decline') {
    if(!canRespond||busy||!detail||(action==='accept'&&!checked))return;
    setBusy(true);setError('');
    try{await respondToCoauthorInvitation(detail,action);setOpen(false);router.refresh();}
    catch(cause){if(cause instanceof AccountError&&cause.code==='conflict'){setDetail(null);setChecked(false);}setError((cause as Error).message);}
    finally{setBusy(false);}
  }
  return <><button ref={trigger} type="button" className={btn('primary','sm','mt-3 min-h-11 rounded-full')} onClick={()=>{setDetail(null);setChecked(false);setError('');setOpen(true);}}><UserPlus className="size-4" aria-hidden/>Respond<span className="sr-only"> to co-author invitation for {invitation.title}</span></button>
    {open&&<WorkspaceDialog className="coauthor-invitation-dialog" title={invitation.author+' invited you to co-author'} showClose trigger={trigger.current} onClose={()=>{if(!busy)setOpen(false);}}>
      <div className="workspace-modal-body space-y-4">
        <div className="rounded-2xl bg-canvas p-4">{detail&&<p className="eyebrow text-brand-600">{detail.type}</p>}<p className="mt-1 font-semibold text-[16px] wrap-anywhere">{detail?.title||invitation.title}</p></div>
        <p className="text-[14.5px] text-ink-600">Co-authors are named on the byline. The primary author manages the draft and editorial revisions. <Link prefetch={false} href={href} className="font-semibold text-brand-700 underline" target="_blank" rel="noopener noreferrer">Read the current draft<span className="sr-only"> (opens in a new tab)</span></Link></p>
        {canRespond&&<label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={checked} disabled={busy} onChange={e=>setChecked(e.target.checked)}/>I have read this draft and agree to be listed as a co-author.</label>}
        {!detail&&!error&&<p role="status" className="text-sm text-ink-600">Loading the current invitation…</p>}
        {detail&&!canRespond&&<p role="status" className="text-sm text-ink-600">This invitation is no longer awaiting your response.</p>}
        {error&&<p role="alert" className="auth-error">{error}</p>}
      </div>
      <footer className="workspace-modal-actions"><button type="button" className={btn('secondary','md','rounded-full')} disabled={busy||!canRespond} onClick={()=>void decide('decline')}>Decline</button><button type="button" className={btn('primary','md','rounded-full')} disabled={busy||!canRespond||!checked} onClick={()=>void decide('accept')}>Accept</button></footer>
    </WorkspaceDialog>}
  </>;
}
