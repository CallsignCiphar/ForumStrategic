"use client";
import {useEffect,useId,useRef} from 'react';
import {createPortal} from 'react-dom';
import {trapModalTab,lockModalScroll} from '@/lib/modal-focus';

/** Native modal focus trapping, predictable Escape, and trigger restoration. */
export function WorkspaceDialog({title,onClose,trigger,fallbackFocus,restoreFocus=()=>true,className="",children}:{title:string;onClose:()=>void;trigger?:HTMLElement|null;fallbackFocus?:()=>HTMLElement|null;restoreFocus?:()=>boolean;className?:string;children:React.ReactNode}) {
 const ref=useRef<HTMLDialogElement>(null),dismiss=useRef(onClose),restore=useRef(restoreFocus),id=useId();dismiss.current=onClose;restore.current=restoreFocus;
 useEffect(()=>{
  const dialog=ref.current;if(!dialog)return;const previous=trigger||fallbackFocus?.()||document.activeElement as HTMLElement|null;
  const cancel=(e:Event)=>{e.preventDefault();dismiss.current();};
  const key=(e:KeyboardEvent)=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismiss.current();return;}
   trapModalTab(dialog,e);
  };
  const closed=()=>{if(dialog.open)return;dialog.showModal();dismiss.current();};
  dialog.addEventListener('cancel',cancel);dialog.addEventListener('keydown',key);dialog.addEventListener('close',closed);
  const releaseScroll=lockModalScroll();dialog.showModal();(dialog.querySelector<HTMLElement>('[data-dialog-initial-focus]')||dialog.querySelector<HTMLElement>('[data-dialog-cancel]'))?.focus();
  return()=>{dialog.removeEventListener('cancel',cancel);dialog.removeEventListener('keydown',key);dialog.removeEventListener('close',closed);dialog.close();releaseScroll();requestAnimationFrame(()=>{if(restore.current()&&previous?.isConnected)previous.focus();});};
 },[]);
 return createPortal(<dialog ref={ref} className={"workspace-modal "+className} aria-labelledby={id}><div className="workspace-modal-inner"><header className="workspace-modal-header"><h2 id={id}>{title}</h2></header>{children}</div></dialog>,document.body);
}
