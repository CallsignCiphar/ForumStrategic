'use client';
import {useEffect,useRef,useState,useTransition} from 'react';
import {useRouter} from 'next/navigation';
import {guardHistory} from '@/lib/navigation-guard';
import {WorkspaceDialog} from './WorkspaceDialog';
type Departure={href?:string; resume?:()=>void; trigger:HTMLElement|null};
/** A confirmed departure never submits the form. Reload and close use the browser prompt. */
export function SettingsLeaveGuard({dirty}:{dirty:boolean}){
 const router=useRouter(),dirtyRef=useRef(dirty),leaving=useRef(false),[pending,setPending]=useState<Departure|null>(null),[navigating,startNavigation]=useTransition();dirtyRef.current=dirty;
 useEffect(()=>{if(!navigating)leaving.current=false;},[navigating]);
 useEffect(()=>{
  const active=()=>dirtyRef.current&&!leaving.current;
  const remove=guardHistory({dirty:active,ask:resume=>setPending({resume,trigger:document.activeElement as HTMLElement|null})});
  const unload=(e:BeforeUnloadEvent)=>{if(active()){e.preventDefault();e.returnValue='';}};
  const click=(e:MouseEvent)=>{
   if(!active()||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!(e.target instanceof Element))return;
   const a=e.target.closest<HTMLAnchorElement>('a[href]');if(!a||a.download||(a.target&&a.target!=='_self'))return;
   const next=new URL(a.href),here=new URL(location.href);if(next.href===here.href||(next.origin===here.origin&&next.pathname===here.pathname&&next.search===here.search))return;
   if(!['http:','https:'].includes(next.protocol))return;
   e.preventDefault();e.stopPropagation();setPending({href:next.href,trigger:a});
  };
  window.addEventListener('beforeunload',unload);document.addEventListener('click',click,true);
  return()=>{remove();window.removeEventListener('beforeunload',unload);document.removeEventListener('click',click,true);};
 },[]);
 function depart(){if(!pending)return;leaving.current=true;setPending(null);if(pending.resume){leaving.current=false;pending.resume();return;}const next=new URL(pending.href!);if(next.origin===location.origin)startNavigation(()=>router.push(next.pathname+next.search+next.hash));else location.assign(next.href);}
 if(!pending)return null;
 return <WorkspaceDialog title="Discard unsaved changes?" trigger={pending.trigger} restoreFocus={()=>!leaving.current} onClose={()=>setPending(null)}><div className="workspace-modal-body"><p>Your changes have not been saved. Stay on this page to keep editing, or discard them and leave.</p></div><div className="workspace-modal-actions"><div className="btn-row"><button type="button" className="btn btn-outline" data-dialog-cancel onClick={()=>setPending(null)}>Keep editing</button><button type="button" className="btn btn-primary" onClick={depart}>Discard and leave</button></div></div></WorkspaceDialog>;
}
