"use client";
import {useEffect,useRef,useState} from 'react';
import {Copy,Download,ShieldCheck} from 'lucide-react';
import QRCode from 'qrcode';
import {accountApi} from '@/lib/auth-client';
import {btn} from '@/components/ui';
import {AuthTitle} from './AuthPresentation';
import {OtpCode} from './OtpCode';

/** Required two-factor enrolment, as the supplied "Step 2 of 2" screen. Codes exist only after the server accepts the app code. */
export function TwoFactorSetup({reset=false}:{reset?:boolean}){
 const [setup,setSetup]=useState<{secret:string;qr:string}|null>(null),[code,setCode]=useState(''),[codes,setCodes]=useState<string[]>([]),[receipt,setReceipt]=useState(''),[saved,setSaved]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),feedback=useRef<HTMLParagraphElement>(null),started=useRef(false);
 const verified=codes.length>0,digits=code.replace(/\D/g,'');
 async function begin(){setBusy(true);setError('');try{const value=await accountApi<{secret:string;uri:string}>('/auth/mfa/setup','POST',{});setSetup({secret:value.secret,qr:await QRCode.toDataURL(value.uri,{width:320,margin:0})});}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 useEffect(()=>{if(started.current)return;started.current=true;void begin();},[]);
 useEffect(()=>{if(error)feedback.current?.focus();},[error]);
 async function verify(value:string){if(busy||verified)return;setBusy(true);setError('');try{const result=await accountApi<{codes:string[];receipt:string}>('/auth/mfa/enable','POST',{code:value});setCodes(result.codes);setReceipt(result.receipt);}catch(e){setError((e as Error).message);setCode('');}finally{setBusy(false);}}
 async function finish(){if(busy||!verified||!saved)return;setBusy(true);setError('');try{await accountApi('/auth/mfa/recovery-codes/confirm','POST',{receipt,saved:true});await accountApi('/auth/logout','POST',{});window.location.replace('/sign-in?ready=1');}catch(e){setError((e as Error).message);setBusy(false);}}
 async function signOut(){setBusy(true);try{await accountApi('/auth/logout','POST',{});window.location.assign('/sign-in');}catch(e){setError((e as Error).message);setBusy(false);}}
 function download(){const url=URL.createObjectURL(new Blob(['PSF backup codes — keep private\n\n'+codes.join('\n')],{type:'text/plain'})),a=document.createElement('a');a.href=url;a.download='psf-backup-codes.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 return <section className="auth-panel source-auth-card two-factor-setup">
  <AuthTitle eyebrow="Step 2 of 2 · Required for your role" title="Set up two-factor authentication" desc={reset?'An administrator reset your authenticator. Set up a new one before using your workspace.':'This keeps peer review and editorial decisions secure.'}/>
  <form className="space-y-8" onSubmit={e=>{e.preventDefault();if(verified)void finish();else if(digits.length===6)void verify(digits);else setError('Enter the 6-digit code from your authenticator app.');}} aria-busy={busy}>
   {error&&<p ref={feedback} tabIndex={-1} role="alert" className="auth-error">{error}</p>}
   <div className="grid sm:grid-cols-[auto_minmax(0,1fr)] gap-6 items-center rounded-3xl bg-canvas p-5">
    {setup?<img src={setup.qr} width={160} height={160} className="size-40 rounded-2xl bg-white p-3 ring-1 ring-line" alt="QR code for your authenticator app"/>:<div className="size-40 rounded-2xl bg-white ring-1 ring-line grid place-items-center text-sm text-ink-500" role="status">{busy?'Loading…':<button type="button" className="font-semibold text-brand-700" onClick={()=>void begin()}>Try again</button>}</div>}
    <div className="min-w-0">
     <p className="step-title">1. Scan with an authenticator app</p>
     <p className="mt-1 text-sm">Or enter this key:</p>
     {setup&&<button type="button" className="mt-2 inline-flex max-w-full items-center gap-2 min-h-11 px-4 py-2 rounded-xl bg-white ring-1 ring-line text-left font-mono text-sm font-semibold tracking-wider text-ink-900" onClick={()=>void navigator.clipboard.writeText(setup.secret).then(()=>setNotice('Setup key copied.'),()=>setError('Copying isn’t available. Select the key and copy it.'))}><span className="min-w-0 wrap-anywhere mfa-secret">{setup.secret.replace(/(.{4})(?=.)/g,'$1 ')}</span><Copy className="size-4 shrink-0 text-ink-400" aria-hidden/><span className="sr-only">Copy setup key</span></button>}
    </div>
   </div>
   <div>
    <p className="step-title mb-3">2. Enter the 6-digit code from the app</p>
    {verified?<p className="flex items-center gap-2 text-sm font-semibold text-brand-700" role="status"><ShieldCheck className="size-5" aria-hidden/>Code accepted. Two-factor authentication is on.</p>
     :<OtpCode hideLabel label="Code from the app" autoFocus={false} value={code} disabled={busy||!setup} invalid={!!error} onChange={value=>{setCode(value);setError('');const next=value.replace(/\D/g,'');if(next.length===6)void verify(next);}}/>}
   </div>
   <div>
    <div className="flex flex-wrap items-center justify-between gap-3 mb-3"><p className="step-title">3. Save your backup codes</p>
     <div className="flex gap-2"><button type="button" className={btn('secondary','sm','rounded-full')} disabled={!verified} onClick={download}><Download className="size-4" aria-hidden/>Download</button><button type="button" className={btn('secondary','sm','rounded-full')} disabled={!verified} onClick={()=>void navigator.clipboard.writeText(codes.join('\n')).then(()=>setNotice('Backup codes copied.'),()=>setError('Copying isn’t available. Download the codes instead.'))}><Copy className="size-4" aria-hidden/>Copy</button></div></div>
    {verified?<ul className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2 list-none p-0 m-0" role="list">{codes.map(value=><li key={value} className="min-h-11 px-2 py-2 rounded-xl bg-canvas grid place-items-center text-center font-mono text-[13px] font-semibold wrap-anywhere"><code>{value}</code></li>)}</ul>
     :<p className="rounded-xl bg-canvas p-4 text-sm">Your backup codes appear here once the app code is accepted. Each code works once.</p>}
    <p className="sr-only" role="status">{notice}</p>{notice&&<p className="mt-2 text-sm text-brand-700" aria-hidden>{notice}</p>}
   </div>
   <div className="space-y-5 pt-6 border-t border-line">
    <label className="two-factor-saved"><input type="checkbox" checked={saved} disabled={!verified||busy} onChange={e=>setSaved(e.target.checked)}/><span>I’ve saved these backup codes</span></label>
    <button className={btn('primary','lg','w-full rounded-full')} disabled={busy||verified&&!saved}><ShieldCheck className="size-5" aria-hidden/>{busy?'Please wait…':'Finish setup'}</button>
   </div>
  </form>
  <button type="button" className="mt-4 min-h-11 text-sm font-semibold text-ink-600 hover:text-ink-900" disabled={busy} onClick={()=>void signOut()}>Sign out</button>
 </section>;
}
