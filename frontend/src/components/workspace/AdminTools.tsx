"use client";
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {BadgeCheck,ChevronDown,FilePlus2,Megaphone,Newspaper,Plus,Search,ShieldCheck,Users} from 'lucide-react';
import type {AdminSearchResult} from '@psf/contracts';
import {accountApi,type AccountUser} from '@/lib/auth-client';
import {WorkspaceDialog} from './WorkspaceDialog';
import {STATUS_LABEL} from '@/lib/workspace';
import './admin-overview.css';
export function AdminTools({user,onSearch}:{user:AccountUser;onSearch:(trigger:HTMLElement|null)=>void}){
 const [create,setCreate]=useState(false),searchTrigger=useRef<HTMLButtonElement>(null),createTrigger=useRef<HTMLButtonElement>(null),box=useRef<HTMLDivElement>(null);
 const quick = [
  { permission: 'users.create', label: 'Invite user', href: '/admin/users/new', icon: Users },
  { permission: 'newsroom.manage', label: 'Newsroom post', href: '/admin/newsroom?new=1', icon: Newspaper },
  { permission: 'articles.write_direct', label: 'Write article', href: '/admin/articles/write', icon: FilePlus2 },
  { permission: 'reports.write_direct', label: 'Write report', href: '/admin/reports/write', icon: FilePlus2 },
  { permission: 'gallery.write_direct', label: 'Add photo', href: '/admin/gallery/write', icon: FilePlus2 },
  { permission: 'factchecks.manage', label: 'Fact check', href: '/admin/fact-checks/new', icon: ShieldCheck },
  { permission: 'ads.manage', view: 'ads.view', label: 'Campaign', href: '/admin/ads/campaigns/new', icon: Megaphone },
  { permission: 'cards.manage', view: 'cards.view', label: 'ID card', href: '/admin/id-cards?issue=1', icon: BadgeCheck },
  { permission: 'cms.edit', label: 'CMS page', href: '/admin/cms/pages/new', icon: FilePlus2 },
 ].filter(({ permission, view }) => user.permissions.includes(permission) && (!view || user.permissions.includes(view)));
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open], [aria-modal="true"]')){e.preventDefault();onSearch(document.activeElement instanceof HTMLElement ? document.activeElement : searchTrigger.current);}if(e.key==='Escape'&&create){setCreate(false);createTrigger.current?.focus();}};document.addEventListener('keydown',key);return()=>document.removeEventListener('keydown',key);},[create,onSearch]);
 useEffect(()=>{if(!create)return;const click=(e:MouseEvent)=>{if(!box.current?.contains(e.target as Node))setCreate(false);};document.addEventListener('click',click);box.current?.querySelector<HTMLAnchorElement>('a')?.focus();return()=>document.removeEventListener('click',click);},[create]);
 return <>
  <div className="hidden max-w-xl flex-1 md:block"><button type="button" ref={searchTrigger} onClick={event => onSearch(event.currentTarget)} aria-label="Search admin"
   className="flex h-11 w-full items-center gap-2 rounded-full bg-canvas px-4 text-left text-ink-700 ring-1 ring-line transition hover:bg-white">
   <Search className="size-4 shrink-0 text-ink-500" aria-hidden />
   <span className="hidden truncate text-[14px] text-ink-600 md:block">Search users, content, reference ID, campaigns, cards</span>
  </button></div>
  <span className="hidden flex-1 md:block" aria-hidden />
  {quick.length > 0 && <div className="relative" ref={box} onBlur={e => {
   if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setCreate(false);
  }}>
   <button type="button" ref={createTrigger} aria-label="Create" onClick={() => setCreate(value => !value)} aria-expanded={create}
    aria-controls="admin-create-links" className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand-800 pr-2.5 pl-3 text-sm font-semibold text-white hover:bg-brand-700 sm:pl-4">
    <Plus className="size-4" aria-hidden /><span className="hidden sm:inline">Create</span><ChevronDown className="size-4 opacity-70" aria-hidden />
   </button>
   {create && <nav id="admin-create-links" aria-label="Quick create" className="absolute right-0 top-full z-40 mt-2 w-60 max-w-[calc(100vw-24px)] animate-fade-in rounded-xl bg-white p-1.5 shadow-pop ring-1 ring-line">
    {quick.map(({ label, href, icon: Icon }) => <Link prefetch={false} key={href} href={href} onClick={() => setCreate(false)}
     className="flex h-11 items-center gap-3 rounded-xl px-3 text-[14px] font-medium hover:bg-brand-50">
     <Icon className="size-[18px] text-brand-700" aria-hidden />{label}
    </Link>)}
   </nav>}
  </div>}
 </>;

}
export function AdminSearchDialog({trigger,onClose}:{trigger:HTMLElement|null;onClose:()=>void}){const [query,setQuery]=useState(''),[result,setResult]=useState<AdminSearchResult|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[retry,setRetry]=useState(0);const input=useRef<HTMLInputElement>(null),leaving=useRef(false);
 useEffect(()=>{input.current?.focus();},[]);useEffect(()=>{setResult(null);setError('');if(query.trim().length<2){setBusy(false);return;}const c=new AbortController();setBusy(true);const timer=setTimeout(()=>{accountApi<AdminSearchResult>('/admin/search','POST',{query:query.trim()},c.signal).then(r=>{if(!c.signal.aborted)setResult(r);}).catch(e=>{if(!c.signal.aborted)setError(e.message);}).finally(()=>{if(!c.signal.aborted)setBusy(false);});},300);return()=>{clearTimeout(timer);c.abort();};},[query,retry]);
 return <WorkspaceDialog title="Search admin" trigger={trigger} restoreFocus={()=>!leaving.current} onClose={onClose}><div className="workspace-modal-body admin-search-body"><label className="auth-form">Search permitted records<input ref={input} type="search" autoComplete="off" value={query} maxLength={100} onChange={e=>setQuery(e.target.value)} placeholder="Name, title, email or reference ID"/></label><p className="small">Results are limited to the records your role can open. </p><div role="status" aria-live="polite">{busy?'Searching…':result?result.groups.reduce((n,g)=>n+g.items.length,0)+' matching records shown.':query.trim().length<2?'Type at least two characters.':''}</div>{error&&<><p role="alert" className="auth-error">{error}</p><button className="btn btn-outline" onClick={()=>setRetry(n=>n+1)}>Try again</button></>}{result&&!result.groups.some(g=>g.items.length)&&<div className="workspace-empty"><h3>No matching records</h3><p>Try another name, title or reference.</p><button className="btn btn-outline" onClick={()=>{setQuery('');input.current?.focus();}}>Clear search</button></div>}{result?.groups.filter(g=>g.items.length).map(g=><section className="admin-search-group" key={g.key}><h3>{g.label}</h3><ul role="list">{g.items.map(item=><li key={item.id}><Link prefetch={false} href={item.href} onClick={()=>{leaving.current=true;onClose();}}><strong>{item.label}</strong><span>{item.detail}</span><small>{STATUS_LABEL[item.status]||item.status}</small></Link></li>)}</ul>{g.hasMore&&<Link prefetch={false} className="text-link" href={g.href} onClick={()=>{leaving.current=true;onClose();}}>View all matching {g.label.toLowerCase()}</Link>}</section>)}</div><div className="workspace-modal-actions"><button className="btn btn-outline" onClick={onClose}>Close search</button></div></WorkspaceDialog>;
}
