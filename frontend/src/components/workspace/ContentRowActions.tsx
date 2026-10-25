"use client";
import {useEffect,useId,useRef,useState} from 'react';
import Link from 'next/link';
import {MoreHorizontal} from 'lucide-react';
import {accountApi} from '@/lib/auth-client';
import type {ManagedPublication,EditorialSubmission} from '@/lib/editorial';
import type {Family} from '@/lib/submissions';
import {WorkspaceDialog} from './WorkspaceDialog';
type ActionLink={label:string;href:string};
export function ContentRowActions({item,family,admin=false,canFeature=false}:{item:{id:string;title:string;status:string;publishedSlug?:string|null;publishedPostId?:string|null;kind?:'publication'|'submission';slug?:string|null};family:Family;admin?:boolean;canFeature?:boolean}){
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[links,setLinks]=useState<ActionLink[]>([]),[copy,setCopy]=useState(''),[publicPath,setPublicPath]=useState<string|null>(null);
 const trigger=useRef<HTMLButtonElement>(null),alert=useRef<HTMLParagraphElement>(null),request=useRef<AbortController|null>(null),generation=useRef(0),menuId=useId();
 const target=(admin?'/admin/':'/portal/')+family+(admin&&item.kind==='publication'?'/published':'')+'/'+item.id;
 useEffect(()=>()=>request.current?.abort(),[]);useEffect(()=>{if(error)alert.current?.focus();},[error]);
 const close=()=>{generation.current++;request.current?.abort();setBusy(false);setOpen(false);};
 async function load(){setOpen(true);setCopy('');setError('');setPublicPath(null);const current=++generation.current;request.current?.abort();request.current=new AbortController();
  if(!admin){setPublicPath(['published','retracted'].includes(item.status)&&item.publishedSlug?'/'+family+'/'+item.publishedSlug:null);const editable=['draft','revisions_requested','returned_formatting','minor_edits'].includes(item.status),withdrawable=['submitted','desk_review','in_review','revisions_requested','returned_formatting','minor_edits','editor_decision'].includes(item.status);setLinks([{label:'View submission',href:target},...editable?[{label:'Edit draft',href:target+'/edit'}]:[],...!['deleted','removed_ban'].includes(item.status)?[{label:'Duplicate as a draft',href:target+'?action=duplicate'}]:[],...withdrawable?[{label:'Withdraw submission',href:target+'?action=withdraw'}]:[],...item.status==='draft'?[{label:'Delete draft',href:target+'?action=delete'}]:[],...item.status==='published'&&item.publishedPostId?[{label:'Request an update',href:'/portal/publications/'+item.publishedPostId+'/updates'}]:[]]);return;}
  setBusy(true);setLinks([]);
  try{const data=await accountApi<{publication?:ManagedPublication;submission?:EditorialSubmission}>(item.kind==='publication'?'/admin/publications/'+item.id:'/submissions/'+item.id,'GET',undefined,request.current.signal);if(current!==generation.current)return;
   const record=data.publication||data.submission!;const slug=data.publication?.slug||data.submission?.published?.slug;setPublicPath(['published','retracted'].includes(data.publication?.status||data.submission?.published?.status||'')&&slug?'/'+family+'/'+slug:null);const actions:ActionLink[]=[{label:item.kind==='publication'?'Manage publication':'View / review',href:target}];
   if(record.canEdit)actions.push({label:item.kind==='publication'?'Edit publication':'Edit manuscript',href:target+'/edit'});
   for(const action of record.actions||[])if(!('disabledReason' in action&&action.disabledReason))actions.push({label:action.label,href:target+'?action='+encodeURIComponent(action.action)});
   if(record.deletion?.canDelete)actions.push({label:'Delete content',href:target+'?action=delete'});if(record.deletion?.canRestore)actions.push({label:'Restore content',href:target+'?action=restore'});
   if(item.kind==='publication'&&canFeature&&['published','scheduled'].includes(record.status))actions.push({label:'Feature this publication',href:'/admin/featured?post='+item.id});
   actions.push({label:'Version history',href:target+'#content-history'});setLinks(actions);
  }catch(e){if(current===generation.current&&!request.current?.signal.aborted)setError((e as Error).message);}finally{if(current===generation.current)setBusy(false);}
 }
 return <><button ref={trigger} className="workspace-user-trigger" aria-label={'Actions for '+item.title} aria-haspopup="dialog" aria-controls={menuId} onClick={()=>void load()}><MoreHorizontal size={20}/></button>{open&&<WorkspaceDialog title="Content actions" trigger={trigger.current} onClose={close}><div className="workspace-modal-body" id={menuId}><p className="content-action-title">{item.title}</p>{busy?<p role="status">Checking available actions…</p>:error?<><p ref={alert} tabIndex={-1} role="alert" className="auth-error">{error}</p><button className="btn btn-outline" onClick={()=>void load()}>Try again</button></>:<ul className="content-action-links" role="list">{links.map(a=><li key={a.label}><Link href={a.href} onClick={close}>{a.label}</Link></li>)}{publicPath&&<><li><Link href={publicPath} target="_blank" onClick={close}>View on site ↗</Link></li><li><button onClick={async()=>{try{await navigator.clipboard.writeText(new URL(publicPath,location.origin).href);setCopy('Public link copied.');}catch{setCopy('Copy is unavailable. Use View on site to select the public address.');}}}>Copy public link</button></li></>}</ul>}{copy&&<p role="status">{copy}</p>}</div><footer className="workspace-modal-actions"><button data-dialog-cancel className="btn btn-outline" onClick={close}>Close actions</button></footer></WorkspaceDialog>}</>;
}
