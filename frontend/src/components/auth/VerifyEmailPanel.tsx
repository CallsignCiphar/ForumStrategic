"use client";
import Link from 'next/link';
import {useEffect,useRef,useState} from 'react';
import {CheckCircle2} from 'lucide-react';
import {accountApi} from '@/lib/auth-client';
export function VerifyEmailPanel(){
 const [token,setToken]=useState(''),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[done,setDone]=useState(false),[error,setError]=useState(''),feedback=useRef<HTMLParagraphElement>(null);
 useEffect(()=>{const value=new URLSearchParams(location.hash.slice(1)).get('token')||'';setToken(/^[A-Za-z0-9_-]{43}$/.test(value)?value:'');setReady(true);},[]);
 useEffect(()=>{if(error)feedback.current?.focus();},[error]);
 return <><h1>{done?'Email verified':'Verify your email'}</h1>{done?<><CheckCircle2 className="size-12 text-brand-700 my-6" aria-hidden/><p>Your email address has been verified. You can sign in with your corrected address and existing password.</p><Link className="btn btn-primary mt-7" href="/sign-in">Back to sign in</Link></>:<><p>Confirm that this inbox belongs to you. Opening the email link alone does not verify an address.</p>{error&&<p ref={feedback} tabIndex={-1} className="auth-error" role="alert">{error}</p>}{ready&&!token?<p className="auth-error" role="alert">The verification link is missing or invalid. Sign in and request a new link from Account.</p>:<button className="btn btn-primary mt-7" disabled={!ready||busy} onClick={async()=>{setBusy(true);setError('');try{await accountApi('/auth/verify-email','POST',{token});history.replaceState(null,'',location.pathname);setDone(true);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}>{busy?'Verifying…':'Verify email address'}</button>}<p className="auth-link-note"><Link href="/sign-in">Sign in</Link> to request another link.</p></>}</>;
}
