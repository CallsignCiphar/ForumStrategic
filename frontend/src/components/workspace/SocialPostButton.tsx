"use client";
import {useRef,useState} from 'react';
import {ImageDown} from 'lucide-react';
import {btn} from '@/components/ui';
import {SocialPostDialog,type SocialTarget} from './SocialPostDialog';

/** Opens the ready-made social post image for a live article or report. */
export function SocialPostButton(target:SocialTarget){
 const [open,setOpen]=useState(false),trigger=useRef<HTMLButtonElement>(null);
 return <>
  <button ref={trigger} type="button" className={btn('secondary','md','rounded-full')} onClick={()=>setOpen(true)}><ImageDown className="size-4" aria-hidden/>Social image</button>
  {open&&<SocialPostDialog target={target} trigger={trigger.current} onClose={()=>setOpen(false)}/>}
 </>;
}
