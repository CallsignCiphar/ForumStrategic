"use client";
import {cloneElement,useEffect,useId,useRef,useState,type ReactElement,type FormHTMLAttributes} from 'react';
import Link from 'next/link';
import {SlidersHorizontal} from 'lucide-react';
import {TABLE_MODULES,tableConfig,tableViewHref} from '../../../../shared/workspace-tables';
import {WorkspaceDialog} from './WorkspaceDialog';
import './table-views.css';
/** Keep presentation preferences through native GET filter forms. */
export function TableViewFields({query}:{query:string}){
 const sp=new URLSearchParams(query);
 return <>{['view','columns','pageSize'].map(key=><input key={key} type="hidden" name={key} value={sp.get(key)||(key==='pageSize'?'25':'')}/>)}</>;
}
export function TableFilters({module,query,path,label,live=false,children}:{module:string;query:string;path?:string;label?:string;live?:boolean;children:ReactElement<FormHTMLAttributes<HTMLFormElement>>}){
 const [open,setOpen]=useState(false),button=useRef<HTMLButtonElement>(null),id=useId(),def=TABLE_MODULES[module],config=tableConfig(module,query);
 const count=Object.entries(path?Object.fromEntries([...new URLSearchParams(query)].filter(([key])=>!['family','page'].includes(key)).map(([key,value])=>[key,[value]])):config.filters).filter(([k,v])=>!['sort','direction','pageSize','columns','view'].includes(k)&&v.some(s=>s&&s!=='all')).length;
 useEffect(()=>{if(!live)setOpen(false);},[query,live]);
 useEffect(()=>{if(!open)return;const frame=requestAnimationFrame(()=>document.getElementById(id)?.querySelector<HTMLElement>('input:not([type=hidden]),select,textarea')?.focus());return()=>cancelAnimationFrame(frame);},[open,id]);
 return <><button ref={button} className="btn btn-outline listing-filter-trigger" onClick={()=>setOpen(true)} aria-haspopup="dialog"><SlidersHorizontal size={16} aria-hidden/>Search and filters{count>0&&<span className="workspace-badge">{count} active</span>}</button>{open&&<WorkspaceDialog title={(label||def.label)+' filters'} className="workspace-filter-drawer" trigger={button.current} onClose={()=>setOpen(false)}><div className="workspace-modal-body">{cloneElement(children,{id,action:children.props.action||path||def.path,method:children.props.method||'get',className:(children.props.className||'')+' listing-filter-form'})}</div><footer className="workspace-modal-actions"><Link className="text-link" onClick={()=>setOpen(false)} href={path||tableViewHref(module,{...config,filters:def.clearFilters||{}},new URLSearchParams(query).get('view')||undefined)}>Clear filters</Link><div className="btn-row"><button data-dialog-cancel className="btn btn-outline" onClick={()=>{if(live)(document.getElementById(id) as HTMLFormElement|null)?.requestSubmit();setOpen(false);}}>{live?'Done':'Cancel'}</button>{!live&&<button type="submit" form={id} className="btn btn-primary">Apply filters</button>}</div></footer></WorkspaceDialog>}</>;
}
