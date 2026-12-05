"use client";
import {useEffect,useId,useRef} from 'react';
import {createPortal} from 'react-dom';
import {X} from 'lucide-react';
import {trapModalTab,lockModalScroll} from '@/lib/modal-focus';

/** Native modal focus trapping, predictable Escape, and trigger restoration. */
export function WorkspaceDialog({title,onClose,trigger,fallbackFocus,restoreFocus=()=>true,className="",showClose=true,description,children}:{title:string;showClose?:boolean;description?:string;onClose:()=>void;trigger?:HTMLElement|null;fallbackFocus?:()=>HTMLElement|null;restoreFocus?:()=>boolean;className?:string;children:React.ReactNode}) {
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
 return createPortal(<dialog ref={ref} className={"workspace-modal "+className} aria-labelledby={id}><div className="workspace-modal-inner"><header className="workspace-modal-header">{description?<div className="min-w-0"><h2 id={id}>{title}</h2><p className="mt-1.5 text-[14.5px] leading-relaxed text-ink-600">{description}</p></div>:<h2 id={id}>{title}</h2>}{showClose&&<button type="button" aria-label="Close dialog" className="-mr-2 grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent hover:bg-canvas" onClick={onClose}><X className="size-5" aria-hidden/></button>}</header>{children}</div></dialog>,document.body);
}
