"use client";
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import type {PublicAuthorProfile,Topic} from '@psf/contracts';
import type {PublicProfileDraft} from '../../../../shared/profile-preview';
import type {ProfilePhoto} from './ProfileFields';
import {accountApi} from '@/lib/auth-client';
import {contentHref} from '@/lib/site';
import {formatDate} from '@/lib/format';
import {ExternalLink} from 'lucide-react';
import {btn} from '@/components/ui';
export function ProfileLivePreview({draft,photo,cover,expertise,topics,hasSaved,revision,dirty,researchEnabled=true,photographer=false}:{draft:PublicProfileDraft;photo:ProfilePhoto|null;cover?:ProfilePhoto|null;expertise:string[];topics:Topic[];hasSaved:boolean;revision:string;dirty:boolean;researchEnabled?:boolean;photographer?:boolean}){
 const [snapshot,setSnapshot]=useState<PublicAuthorProfile|null>(null),[loading,setLoading]=useState(hasSaved),[error,setError]=useState(''),[retry,setRetry]=useState(0),feedback=useRef<HTMLParagraphElement>(null);
 useEffect(()=>{
  if(!hasSaved){setSnapshot(null);setLoading(false);setError('');return;}
  const request=new AbortController();setLoading(true);setError('');setSnapshot(null);
  accountApi<PublicAuthorProfile>('/me/profile/preview','GET',undefined,request.signal).then(value=>{if(!request.signal.aborted)setSnapshot(value);}).catch(e=>{if(!request.signal.aborted)setError((e as Error).message);}).finally(()=>{if(!request.signal.aborted)setLoading(false);});
  return()=>request.abort();
 },[hasSaved,revision,retry]);
 useEffect(()=>{if(error)feedback.current?.focus();},[error]);
 const choices=topics.flatMap(t=>[{slug:t.slug,name:t.name},...t.subtopics.map(s=>({slug:t.slug+'/'+s.slug,name:t.name+' / '+s.name}))]),name=!draft.isPublic&&snapshot?.name?snapshot.name:draft.name,initials=name.split(/\s+/).map(s=>[...s][0]).slice(0,2).join('').toLocaleUpperCase();
 return <aside className="profile-editor-preview" aria-labelledby="profile-live-title">
  <div className="rounded-[28px] bg-white shadow-soft overflow-hidden">
   <div className="relative h-24 overflow-hidden bg-gradient-to-br from-brand-700 to-brand-950">{draft.isPublic&&cover&&<img src={cover.url} alt={cover.alt} width={320} height={96} className="absolute inset-0 size-full object-cover"/>}</div>
   <div className="relative -mt-10 px-5 pb-5 sm:px-6 sm:pb-6">
    {draft.isPublic&&photo?<img className="size-20 object-cover rounded-full ring-4 ring-white" src={photo.url} alt={photo.alt} width={80} height={80}/>:<span className="size-20 rounded-full bg-mint-100 text-brand-800 grid place-items-center font-bold text-2xl ring-4 ring-white" aria-hidden>{initials}</span>}
    <h2 id="profile-live-title" className="mt-4 eyebrow text-ink-600">Live preview</h2>
    {dirty&&<p className="mt-2 text-sm text-ink-600">Previewing your edits. Save your profile to apply changes.</p>}
   <h3 className="mt-1 font-serif text-[24px] font-semibold wrap-anywhere">{name}</h3>
   {draft.isPublic?<>{(draft.title||draft.affiliation)&&<p className="profile-live-affiliation">{[draft.title,draft.affiliation].filter(Boolean).join(' · ')}</p>}{draft.department&&<p className="small">{draft.department}</p>}{snapshot?.badges.length? <ul className="profile-live-tags" aria-label="Contributor roles">{snapshot.badges.map(b=><li key={b}>{b}</li>)}</ul>:null}{draft.bio&&<p className="profile-live-bio">{draft.bio}</p>}{expertise.length>0&&<ul className="profile-live-tags" aria-label="Preview areas of expertise">{expertise.map(slug=><li key={slug}>{choices.find(t=>t.slug===slug)?.name||slug}</li>)}</ul>}{photo&&<p className="small">Photo: {photo.credit}</p>}</>:<p className="profile-live-private">Public details are off. Readers see your approved byline and published work.</p>}
   <section className="profile-live-work" aria-labelledby="profile-live-work-title"><h4 id="profile-live-work-title">Published work</h4>{loading?<p role="status">Loading published work…</p>:error?<><p ref={feedback} tabIndex={-1} role="alert" className="auth-error">{error}</p><button type="button" className="text-link" onClick={()=>setRetry(v=>v+1)}>Try again</button></>:snapshot?<><dl>{([['article','Articles'],['report','Reports'],['research','Research']] as const).filter(([key])=>key!=='research'||researchEnabled).map(([key,label])=><div key={key}><dt>{label}</dt><dd>{snapshot.counts[key]}</dd></div>)}{photographer&&<div><dt>Photos</dt><dd>{snapshot.photoCount??0}</dd></div>}</dl>{snapshot.items.length?<ul className="profile-live-publications">{snapshot.items.slice(0,3).map(item=><li key={item.slug}><span>{item.publicationKind==='research'?'Research':item.publicationKind==='report'?'Report':item.format} · {formatDate(item.publishedAt)}</span><Link href={contentHref(item)} target="_blank">{item.title}<span className="sr-only"> (opens in a new tab)</span></Link></li>)}</ul>:<p>Published work will appear here.</p>}<button type="button" className="text-link" onClick={()=>setRetry(v=>v+1)}>Refresh published work</button></>:<p>Save your profile to open the full author preview.</p>}</section>
    {snapshot?.eligible&&!dirty&&<Link className={btn('secondary','md','mt-5 w-full rounded-full')} href={'/authors/'+encodeURIComponent(snapshot.slug)} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-4 shrink-0" aria-hidden />View public page<span className="sr-only"> (opens in a new tab)</span></Link>}
    {photographer&&!!snapshot?.photoCount&&!dirty&&<Link className={btn('secondary','md','mt-5 w-full rounded-full')} href={'/photographers/'+encodeURIComponent(snapshot.slug)} target="_blank" rel="noopener noreferrer">View photographer page<span className="sr-only"> (opens in a new tab)</span></Link>}
    {hasSaved&&<Link href="/portal/profile/preview" className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 hover:underline" target="_blank">Full saved preview<span className="sr-only"> (opens in a new tab)</span></Link>}
   </div>
  </div>
 </aside>;
}
