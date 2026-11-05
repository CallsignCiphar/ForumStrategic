'use client';
import {useEffect,useRef,useState,useTransition} from 'react';
import {useRouter} from 'next/navigation';
import {Search} from 'lucide-react';
export function InboxSearch({query,value,canViewIp}:{query:string;value:string;canViewIp:boolean}){
 const router=useRouter(),[search,setSearch]=useState(value),[pending,startTransition]=useTransition(),last=useRef(value),input=useRef<HTMLInputElement>(null);
 useEffect(()=>{if(document.activeElement!==input.current){setSearch(value);last.current=value;}},[value]);
 useEffect(()=>{if(search===last.current)return;const timer=setTimeout(()=>{last.current=search;const params=new URLSearchParams(query);params.delete('page');params.delete('ip');params.delete('view');if(search.trim())params.set('q',search.trim());else params.delete('q');startTransition(()=>router.replace('/admin/inbox?'+params,{scroll:false}));},300);return()=>clearTimeout(timer);},[search,query,router]);
 useEffect(()=>{const media=window.matchMedia('(min-width:1024px)');const keepFocusVisible=()=>requestAnimationFrame(()=>{const root=input.current?.closest('.inbox-workspace'),active=document.activeElement;if(root&&active instanceof HTMLElement&&root.contains(active)&&!active.getClientRects().length){const visible=[...root.querySelectorAll<HTMLElement>('a[href],input,button,summary')].find(el=>el.getClientRects().length>0);visible?.focus();}});media.addEventListener('change',keepFocusVisible);return()=>media.removeEventListener('change',keepFocusVisible);},[]);
 return <form className="inbox-search" role="search" aria-label="Search inbox" action="/admin/inbox" method="get" onSubmit={e=>{e.preventDefault();input.current?.blur();}}><Search size={17} aria-hidden/><input ref={input} type="search" name="q" aria-label="Search inbox" maxLength={120} value={search} onChange={e=>setSearch(e.target.value)} placeholder={canViewIp?'Search name, email, subject or IP':'Search name, email or subject'}/><span className="sr-only" role="status">{pending?'Updating messages…':''}</span></form>;
}
