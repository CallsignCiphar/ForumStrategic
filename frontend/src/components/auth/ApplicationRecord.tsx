"use client";
import {CONTRIBUTOR_NAMES,type ContributorTrack} from '../../../../shared/contributor-tracks';
import type {Topic} from '@psf/contracts';
import {applicationReference,type ApplicationRecord as Record,type ApplicationView} from '@/lib/applications';
import type {ProfilePhoto} from '@/components/workspace/ProfileFields';
import {ApplicationFields,ApplicationSocialLinks,ApplicationDeclarations} from '@/components/workspace/ApplicationFields';
import {PrivateFileList} from '@/components/workspace/PrivateFileField';
import {StatusBadge} from '@/components/workspace/StatusBadge';
import {workspaceDate} from '@/lib/workspace';
import type {ReactNode} from 'react';
export function applicationExpertise(topics:Topic[],values:string[]){const names=new Map(topics.flatMap(topic=>[[topic.slug,topic.name],...topic.subtopics.map(sub=>[topic.slug+'/'+sub.slug,topic.name+' / '+sub.name])] as [string,string][]));return values.map(value=>names.get(value)||value.split('/').map(part=>part.replaceAll('-',' ').replace(/^./,letter=>letter.toUpperCase())).join(' / '));}
export function ApplicationRecordHeader({item,user,topics,photo,showStatus=true,mayEdit=true,currentTrack=null,profileMode=false,compact=false}:{compact?:boolean;item:Record;user:ApplicationView['user']|null;topics:Topic[];photo?:ProfilePhoto|null;showStatus?:boolean;mayEdit?:boolean;currentTrack?:ContributorTrack|null;profileMode?:boolean}){
 const name=[item.profile.firstName,item.profile.lastName].filter(Boolean).join(' ')||user?.name,label=CONTRIBUTOR_NAMES[item.track],reference=applicationReference(item);
 const email=user&&<span className="application-record-email">{user.email}</span>,verification=user?.emailVerified!==undefined&&<span className={'application-verification'+(profileMode?' application-verification-badge':'')} data-verified={user.emailVerified}>{user.emailVerified?'Email verified':'Email not verified'}</span>;
 const facts:[string,ReactNode][]=[
  ['Reference',<span className="font-mono wrap-anywhere">{reference}{item.attempt>0&&<> · Attempt {item.attempt}</>}</span>],
  ['Track',label],
  ['Submitted',item.submittedAt?<time dateTime={item.submittedAt}>{workspaceDate(item.submittedAt)}</time>:'Not submitted'],
  ['Email',<>{email}{verification&&<span className="block">{verification}</span>}</>],
  ['Name',<span className="flex flex-wrap items-center gap-2">{photo&&<img className="size-8 rounded-full object-cover" src={photo.url} alt={photo.alt} width={32} height={32}/>}<span>{name}</span></span>],
  ...(currentTrack?[['Current role',CONTRIBUTOR_NAMES[currentTrack]]] as [string,string][]:[]),
 ];
 const shown:[string,ReactNode][]=compact?[
  ['Reference',<span className="wrap-anywhere">{reference}{item.attempt>1&&<> · Attempt {item.attempt}</>}</span>],
  ['Role',label],
  facts[2],
  ['Email',<>{email}{user?.emailVerified===false&&<span className="block">{verification}</span>}</>],
 ]:facts;
 return <>
  {showStatus&&!(compact&&item.status==='pending')&&<p className="application-status-banner" role="status" data-status={item.status}>{item.status==='pending'?'Your application is under review.':item.status==='info_requested'?'The application team needs more information. Read and reply below.':item.status==='returned'?'Your application needs changes.':item.status==='withdrawn'?mayEdit?'Your application has been withdrawn. You can edit it before resubmitting.':'Your application has been withdrawn.':item.status==='approved'?'Your application has been approved.':item.status==='temporarily_rejected'?'This application has not been accepted. Read the feedback and reapplication date below.':item.status==='permanently_rejected'?'This application has not been accepted and cannot be resubmitted.':'Your application is a saved draft.'}</p>}
  {profileMode&&<h2 className="application-track-heading">{label} application</h2>}
  <section className="workspace-panel application-panel application-record-card">
   {profileMode&&<div className="application-record-title"><h2>Your profile</h2><StatusBadge status={item.status}/></div>}
   {profileMode&&<><p className="application-reference">Application reference: <span>{reference}</span>{item.attempt>0&&<> · Attempt {item.attempt}</>}</p>
    {item.submittedAt&&<p className="application-record-date">Submitted <time dateTime={item.submittedAt}>{workspaceDate(item.submittedAt)}</time></p>}</>}
   {profileMode?<div className="application-record-person">
    {photo?<img src={photo.url} alt={photo.alt} width={64} height={64}/>:<span className="application-person-initials" aria-hidden>{name?.trim().split(/\s+/).map(part=>[...part][0]).slice(0,2).join('').toUpperCase()||'PSF'}</span>}
    <div><strong>{name}</strong><div className="application-record-contact">{email}{verification}</div>{currentTrack&&<span className="application-current-track">Current role: {CONTRIBUTOR_NAMES[currentTrack]}</span>}</div>
   </div>:<dl className="grid grid-cols-2 gap-3" aria-label="Application details">{shown.map(([key,value])=><div key={key} className="min-w-0 rounded-2xl bg-canvas p-3 sm:p-4"><dt className="text-[13px] text-ink-600">{key}</dt><dd className="mt-0.5 text-[15px] font-semibold wrap-anywhere">{value}</dd></div>)}</dl>}
   {!compact&&(item.profile.designation||item.profile.institution)&&<p>{[item.profile.designation,item.profile.institution].filter(Boolean).join(' · ')}</p>}
   {!compact&&item.track!=='photographer'&&<p className="application-record-expertise">Expertise: {applicationExpertise(topics,Array.isArray(item.profile.expertise)?item.profile.expertise:[]).join(' · ')||'Not supplied'}</p>}
  </section>
 </>;
}
export function ApplicationDecisionFeedback({item}:{item:Record}){return item.decisionNote?<section className="workspace-panel application-panel"><h2>Editor’s comments</h2>{item.decidedAt&&<p className="application-record-date">{workspaceDate(item.decidedAt)}</p>}<blockquote className="application-decision-feedback">{item.decisionNote}</blockquote></section>:null;}
export function ApplicationReadSummary({item}:{item:Record}){
 const sample=typeof item.details.writingSampleFileId==='string'?item.details.writingSampleFileId:null,identity=typeof item.details.idFileId==='string'?item.details.idFileId:null;
 return <section className="workspace-panel application-panel application-read-summary"><h2>Application summary</h2>{item.track==='photographer'?<><ApplicationSocialLinks value={item.details.socialLinks}/><div className="application-review-declarations"><h3>Transparency declarations</h3><ApplicationDeclarations declarations={item.details.declarations} acceptedAt={item.details.declarationAcceptedAt}/></div></>:item.track==='article'?<><p className="application-writing-summary">{String(item.details.statement||'No writing background supplied.')}</p><ApplicationFields data={{publications:item.details.publications||[],profileUrl:item.details.profileUrl||''}}/>{item.applicationModel!=='november_2026'&&<div><h3>Writing sample</h3>{sample?<PrivateFileList ids={[sample]}/>:<p>Not supplied.</p>}</div>}</>:<><ApplicationFields data={item.details}/><div><h3>Student or institutional ID</h3>{identity?<PrivateFileList ids={[identity]}/>:<p>{item.details.idDocumentRemovedAt?'The document was removed under the retention policy.':item.applicationModel==='november_2026'?'Required document unavailable. Contact PSF.':'Not supplied. This document is optional.'}</p>}</div></>}</section>;
}
