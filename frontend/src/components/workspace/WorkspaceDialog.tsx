"use client";
import {useEffect,useId,useRef} from 'react';
import {createPortal} from 'react-dom';

/** Native modal focus trapping, predictable Escape, and trigger restoration. */
export function WorkspaceDialog({title,onClose,trigger,fallbackFocus,restoreFocus=()=>true,className="",children}:{title:string;onClose:()=>void;trigger?:HTMLElement|null;fallbackFocus?:()=>HTMLElement|null;restoreFocus?:()=>boolean;className?:string;children:React.ReactNode}) {
 const ref=useRef<HTMLDialogElement>(null),dismiss=useRef(onClose),restore=useRef(restoreFocus),id=useId();dismiss.current=onClose;restore.current=restoreFocus;
 useEffect(()=>{
  const dialog=ref.current;if(!dialog)return;const previous=trigger||fallbackFocus?.()||document.activeElement as HTMLElement|null,overflow=document.body.style.overflow;
  const cancel=(e:Event)=>{e.preventDefault();dismiss.current();};
  const key=(e:KeyboardEvent)=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismiss.current();return;}
   if(e.key!=='Tab'||e.altKey||e.ctrlKey||e.metaKey)return;
   const items=Array.from(dialog.querySelectorAll<HTMLElement>('a[href],button,input,select,textarea,[tabindex],[contenteditable="true"]')).filter(el=>el.tabIndex>=0&&!el.matches(':disabled')&&!el.closest('[inert]')&&el.getClientRects().length>0&&getComputedStyle(el).visibility!=='hidden');
   const first=items[0],last=items.at(-1),active=document.activeElement,atStop=items.includes(active as HTMLElement);
   if(!first){e.preventDefault();dialog.focus();return;}
   if(e.shiftKey&&(active===first||!atStop)){e.preventDefault();last?.focus();}
   else if(!e.shiftKey&&(active===last||!atStop)){e.preventDefault();first.focus();}
  };
  const closed=()=>{if(dialog.open)return;dialog.showModal();dismiss.current();};
  dialog.addEventListener('cancel',cancel);dialog.addEventListener('keydown',key);dialog.addEventListener('close',closed);
  document.body.style.overflow='hidden';dialog.showModal();(dialog.querySelector<HTMLElement>('[data-dialog-initial-focus]')||dialog.querySelector<HTMLElement>('[data-dialog-cancel]'))?.focus();
  return()=>{dialog.removeEventListener('cancel',cancel);dialog.removeEventListener('keydown',key);dialog.removeEventListener('close',closed);dialog.close();document.body.style.overflow=overflow;requestAnimationFrame(()=>{if(restore.current()&&previous?.isConnected)previous.focus();});};
 },[]);
 return createPortal(<dialog ref={ref} className={"workspace-modal "+className} aria-labelledby={id}><div className="workspace-modal-inner"><header className="workspace-modal-header"><h2 id={id}>{title}</h2></header>{children}</div></dialog>,document.body);
}
