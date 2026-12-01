"use client";
import {useEffect,useId,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import Link from 'next/link';
import {SlidersHorizontal} from 'lucide-react';
import {TABLE_MODULES,tableConfig,tableViewHref} from '../../../../shared/workspace-tables';
import {AdminQuickFilters,type AdminQuickFilterSpec} from './AdminQuickFilters';
import {WorkspaceDialog} from './WorkspaceDialog';
import './table-views.css';
/** Keep presentation preferences through native GET filter forms. */
export function TableViewFields({query}:{query:string}){
 const sp=new URLSearchParams(query);
 return <>{['view','columns','pageSize'].map(key=><input key={key} type="hidden" name={key} value={sp.get(key)||(key==='pageSize'?'25':'')}/>)}</>;
}
export function TableFilters({module,query,path,label,triggerLabel='Search and filters',quick,live=false,children}:{module:string;query:string;path?:string;label?:string;triggerLabel?:string;quick?:AdminQuickFilterSpec;live?:boolean;children:ReactNode}){
 const [open,setOpen]=useState(false),button=useRef<HTMLButtonElement>(null),id=useId(),def=TABLE_MODULES[module],config=tableConfig(module,query);
 const formContainer=useRef<HTMLDivElement>(null);
 const formAction=path||def.path;
 useLayoutEffect(()=>{
  if(!open)return;
  const form=formContainer.current?.querySelector('form');
  if(!form)return;
  form.id=id;
  if(!form.hasAttribute('action'))form.setAttribute('action',formAction);
  if(!form.hasAttribute('method'))form.method='get';
  form.classList.add('listing-filter-form');
 },[open,id,formAction,children]);
 const count=Object.entries(path?Object.fromEntries([...new URLSearchParams(query)].filter(([key])=>!['family','page'].includes(key)).map(([key,value])=>[key,[value]])):config.filters).filter(([k,v])=>!['sort','direction','pageSize','columns','view'].includes(k)&&v.some(s=>s&&s!=='all')).length;
 useEffect(()=>{if(!live)setOpen(false);},[query,live]);
 useEffect(()=>{if(!open)return;const frame=requestAnimationFrame(()=>document.getElementById(id)?.querySelector<HTMLElement>('input:not([type=hidden]),select,textarea')?.focus());return()=>cancelAnimationFrame(frame);},[open,id]);
 const trigger=<button type="button" aria-label={triggerLabel} ref={button} className="btn btn-outline listing-filter-trigger" onClick={()=>setOpen(true)} aria-haspopup="dialog"><SlidersHorizontal size={16} aria-hidden/>{quick?'Filters':triggerLabel}{count>0&&<span className="workspace-badge">{count} active</span>}</button>;
 return <>{quick?<AdminQuickFilters spec={quick}>{trigger}</AdminQuickFilters>:trigger}{open&&<WorkspaceDialog title={(label||def.label)+' filters'} className="workspace-filter-drawer" trigger={button.current} onClose={()=>setOpen(false)}><div ref={formContainer} className="workspace-modal-body">{children}</div><footer className="workspace-modal-actions"><Link className="text-link" onClick={()=>setOpen(false)} href={path||tableViewHref(module,{...config,filters:def.clearFilters||{}},new URLSearchParams(query).get('view')||undefined)}>Clear filters</Link><div className="btn-row"><button data-dialog-cancel className="btn btn-outline" onClick={()=>{if(live)(document.getElementById(id) as HTMLFormElement|null)?.requestSubmit();setOpen(false);}}>{live?'Done':'Cancel'}</button>{!live&&<button type="submit" form={id} className="btn btn-primary">Apply filters</button>}</div></footer></WorkspaceDialog>}</>;
}
