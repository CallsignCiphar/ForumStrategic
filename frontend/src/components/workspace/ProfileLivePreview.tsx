"use client";
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import type {PublicAuthorProfile,Topic} from '@psf/contracts';
import type {PublicProfileDraft} from '../../../../shared/profile-preview';
import type {ProfilePhoto} from './ProfileFields';
import {accountApi} from '@/lib/auth-client';
import {contentHref} from '@/lib/site';
import {formatDate} from '@/lib/format';
export function ProfileLivePreview({draft,photo,cover,expertise,topics,hasSaved,revision,dirty}:{draft:PublicProfileDraft;photo:ProfilePhoto|null;cover?:ProfilePhoto|null;expertise:string[];topics:Topic[];hasSaved:boolean;revision:string;dirty:boolean}){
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
  <div className="profile-preview-header"><h2 id="profile-live-title">Live preview</h2>{hasSaved&&<Link href="/portal/profile/preview" target="_blank">Full saved preview<span className="sr-only"> (opens in a new tab)</span></Link>}</div>
  <div className="profile-live-card">{draft.isPublic&&cover&&<img src={cover.url} alt={cover.alt} width={320} height={80} style={{width:"100%",height:"auto",aspectRatio:"4/1",objectFit:"cover",borderRadius:12,marginBottom:16}}/>}<p className="profile-live-hint">{dirty?'Previewing your edits. Save your profile to apply changes.':'Your author profile and published work.'}</p>
   {draft.isPublic&&photo?<img className="profile-live-avatar" src={photo.url} alt={photo.alt} width={96} height={96}/>:<span className="profile-live-avatar" aria-hidden>{initials}</span>}
   <h3>{name}</h3>
   {draft.isPublic?<>{(draft.title||draft.affiliation)&&<p className="profile-live-affiliation">{[draft.title,draft.affiliation].filter(Boolean).join(' · ')}</p>}{draft.department&&<p className="small">{draft.department}</p>}{snapshot?.badges.length? <ul className="profile-live-tags" aria-label="Contributor roles">{snapshot.badges.map(b=><li key={b}>{b}</li>)}</ul>:null}{draft.bio&&<p className="profile-live-bio">{draft.bio}</p>}{expertise.length>0&&<ul className="profile-live-tags" aria-label="Preview areas of expertise">{expertise.map(slug=><li key={slug}>{choices.find(t=>t.slug===slug)?.name||slug}</li>)}</ul>}{photo&&<p className="small">Photo: {photo.credit}</p>}</>:<p className="profile-live-private">Public details are off. Readers see your approved byline and published work.</p>}
   <section className="profile-live-work" aria-labelledby="profile-live-work-title"><h4 id="profile-live-work-title">Published work</h4>{loading?<p role="status">Loading published work…</p>:error?<><p ref={feedback} tabIndex={-1} role="alert" className="auth-error">{error}</p><button type="button" className="text-link" onClick={()=>setRetry(v=>v+1)}>Try again</button></>:snapshot?<><dl>{([['article','Articles'],['report','Reports'],['research','Research']] as const).map(([key,label])=><div key={key}><dt>{label}</dt><dd>{snapshot.counts[key]}</dd></div>)}</dl>{snapshot.items.length?<ul className="profile-live-publications">{snapshot.items.slice(0,3).map(item=><li key={item.slug}><span>{item.publicationKind==='research'?'Research':item.publicationKind==='report'?'Report':item.format} · {formatDate(item.publishedAt)}</span><Link href={contentHref(item)} target="_blank">{item.title}<span className="sr-only"> (opens in a new tab)</span></Link></li>)}</ul>:<p>Published work will appear here.</p>}<button type="button" className="text-link" onClick={()=>setRetry(v=>v+1)}>Refresh published work</button></>:<p>Save your profile to open the full author preview.</p>}</section>
  </div>
 </aside>;
}
