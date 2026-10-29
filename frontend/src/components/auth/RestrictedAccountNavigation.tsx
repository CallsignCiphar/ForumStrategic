"use client";
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useEffect,useRef,useState} from 'react';
import {accountApi} from '@/lib/auth-client';
export function RestrictedAccountNavigation({applicationHref}:{applicationHref?:string}){
 const path=usePathname(),[busy,setBusy]=useState(false),[error,setError]=useState(''),notice=useRef<HTMLParagraphElement>(null);
 useEffect(()=>{if(error)notice.current?.focus();},[error]);
 async function signOut(){if(busy)return;setBusy(true);setError('');try{await accountApi('/auth/logout','POST',{});window.location.assign('/sign-in');}catch(e){setError((e as Error).message);setBusy(false);}}
 return <><nav className="auth-account-nav" aria-label="Your account">{applicationHref&&<Link href={applicationHref} aria-current={path==='/portal/application'?'page':undefined}>Application</Link>}<Link href="/portal/account" aria-current={path==='/portal/account'?'page':undefined}>Account</Link><button type="button" disabled={busy} aria-busy={busy} onClick={()=>void signOut()}>{busy?'Signing out…':'Sign out'}</button></nav>{error&&<p ref={notice} tabIndex={-1} role="alert" className="auth-error">{error}</p>}</>;
}
