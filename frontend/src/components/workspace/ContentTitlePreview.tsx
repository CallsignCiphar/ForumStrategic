"use client";
import Link from 'next/link';
import {useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import {Info} from 'lucide-react';
import type {Image} from '@psf/contracts';
export function ContentTitlePreview({title,summary,image,href}:{title:string;summary:string;image:Image|null;href:string}){
 const id=useId(),anchor=useRef<HTMLDivElement>(null),box=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null),[open,setOpen]=useState(false),[point,setPoint]=useState({left:16,top:80,maxHeight:480});
 const hide=()=>{if(timer.current)clearTimeout(timer.current);box.current?.hidePopover();setOpen(false);};
 const show=()=>{if(timer.current)clearTimeout(timer.current);setOpen(true);box.current?.showPopover();};
 const position=()=>{
  const row=anchor.current?.getBoundingClientRect(),popup=box.current;
  if(!row||!popup)return;
  const margin=16,gap=8,below=window.innerHeight-row.bottom-gap-margin,above=row.top-gap-margin,height=Math.min(480,popup.scrollHeight+2);
  const fitsBelow=below>=height||below>=above;
  const maxHeight=Math.min(480,Math.max(1,fitsBelow?below:above));
  setPoint({left:Math.max(margin,Math.min(row.left,window.innerWidth-popup.offsetWidth-margin)),top:fitsBelow?row.bottom+gap:row.top-gap-Math.min(height,maxHeight),maxHeight});
 };
 useLayoutEffect(()=>{if(open)position();},[open]);
 const later=()=>{timer.current=setTimeout(()=>{if(!box.current?.matches(':hover')&&document.activeElement!==trigger.current)hide();},150);};
 useEffect(()=>{const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')hide();};const outside=(e:Event)=>{if(e.target instanceof Node&&(box.current?.contains(e.target)||trigger.current?.contains(e.target)))return;hide();};window.addEventListener('keydown',escape);window.addEventListener('resize',hide);document.addEventListener('pointerdown',outside);document.addEventListener('scroll',outside,true);return()=>{window.removeEventListener('keydown',escape);window.removeEventListener('resize',hide);document.removeEventListener('pointerdown',outside);document.removeEventListener('scroll',outside,true);if(timer.current)clearTimeout(timer.current);};},[]);
 return <div ref={anchor} className="content-title-with-preview" onPointerEnter={e=>{if(e.pointerType==='mouse')show();}} onPointerLeave={later}><Link className="content-title-truncate" href={href} title={title}>{title}</Link><button ref={trigger} className="content-preview-trigger" aria-label={'Preview details for '+title} aria-describedby={open?id:undefined} onFocus={show} onBlur={later} onClick={show}><Info size={16}/></button><div ref={box} id={id} popover="manual" role="tooltip" className="content-title-preview" style={point} onPointerEnter={()=>{if(timer.current)clearTimeout(timer.current);}} onPointerLeave={later}>{open&&<>{image&&<img src={image.url} alt={image.alt||''} onLoad={position}/>}<h3>{title}</h3><p>{summary||'No summary supplied.'}</p></>}</div></div>;
}
