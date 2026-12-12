"use client";
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import type {PublicAuthorProfile,Topic} from '@psf/contracts';
import type {PublicProfileDraft} from '../../../../shared/profile-preview';
import type {ProfilePhoto} from './ProfileFields';
import {accountApi} from '@/lib/auth-client';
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
    <h2 id="profile-live-title" className="mt-4 eyebrow text-ink-500">Preview</h2>
    {dirty&&<p className="mt-2 text-sm text-ink-600">Previewing your edits. Save your profile to apply changes.</p>}
   <h3 className="mt-1 font-serif text-[24px] font-semibold wrap-anywhere">{name}</h3>
   {draft.isPublic?<>{(draft.title||draft.affiliation)&&<p className="text-[14px] font-semibold text-brand-700 wrap-anywhere">{[draft.title,draft.affiliation].filter(Boolean).join(', ')}</p>}{draft.bio&&<p className="mt-3 text-[14.5px] text-ink-600 wrap-anywhere">{draft.bio}</p>}{expertise.length>0&&<ul className="mt-4 flex list-none flex-wrap gap-1.5 p-0" aria-label="Preview areas of expertise">{expertise.map(slug=><li key={slug} className="min-h-7 px-2.5 py-1 rounded-full bg-mint-100 text-brand-800 text-[12px] font-semibold">{choices.find(t=>t.slug===slug)?.name||slug}</li>)}</ul>}{photo&&<p className="small">Photo: {photo.credit}</p>}</>:<p className="profile-live-private">Public details are off. Readers see your approved byline and published work.</p>}
   {loading?<p className="mt-4 text-[13px] text-ink-500" role="status">Loading published work…</p>:error?<><p ref={feedback} tabIndex={-1} role="alert" className="auth-error">{error}</p><button type="button" className="text-link" onClick={()=>setRetry(v=>v+1)}>Try again</button></>:snapshot?<p className="mt-4 text-[13px] text-ink-500">{([['article','article','articles'],['research','research paper','research papers'],['report','report','reports']] as const).filter(([key])=>key!=='research'||researchEnabled).map(([key,one,many])=>snapshot.counts[key]+' '+(snapshot.counts[key]===1?one:many)).concat(photographer?[(snapshot.photoCount??0)+' '+(snapshot.photoCount===1?'photo':'photos')]:[]).join(' · ')}</p>:<p className="mt-4 text-[13px] text-ink-500">Save your profile to open the full author preview.</p>}
    {snapshot?.eligible&&!dirty&&<Link className={btn('secondary','md','mt-5 w-full rounded-full')} href={'/authors/'+encodeURIComponent(snapshot.slug)} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-4 shrink-0" aria-hidden />View public page<span className="sr-only"> (opens in a new tab)</span></Link>}
    {photographer&&!!snapshot?.photoCount&&!dirty&&<Link className={btn('secondary','md','mt-5 w-full rounded-full')} href={'/photographers/'+encodeURIComponent(snapshot.slug)} target="_blank" rel="noopener noreferrer">View photographer page<span className="sr-only"> (opens in a new tab)</span></Link>}
    {hasSaved&&!(snapshot?.eligible&&!dirty)&&<Link href="/portal/profile/preview" className={btn('secondary','md','mt-5 w-full rounded-full')} target="_blank"><ExternalLink className="size-4 shrink-0" aria-hidden />Full saved preview<span className="sr-only"> (opens in a new tab)</span></Link>}
   </div>
  </div>
 </aside>;
}
