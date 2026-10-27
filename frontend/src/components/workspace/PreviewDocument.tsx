"use client";
import {useEffect} from "react";
/** Keep the saved draft visible while citations remain navigable. Other links open separately. */
export function PreviewDocument({id,revision}:{id:string;revision:number}){
 useEffect(()=>{
  const click=(event:MouseEvent)=>{const a=(event.target as Element).closest?.('a[href]');if(!(a instanceof HTMLAnchorElement)||event.defaultPrevented)return;const href=new URL(a.href,location.href);if(href.origin===location.origin&&href.pathname===location.pathname&&href.search===location.search&&href.hash)return;if(window.parent===window)return;a.target='_blank';a.rel='noopener noreferrer';};
  document.addEventListener('click',click,true);window.parent.postMessage({type:"psf:editorial-preview-ready",id,revision},window.location.origin);
  return()=>document.removeEventListener('click',click,true);
 },[id,revision]);
 return <span hidden data-editorial-preview-id={id} data-editorial-preview-revision={revision}/>;
}
