"use client";
import {useEffect,useRef,useState} from 'react';

export type StripLogo={href:string;name:string;src:string;width:number|null;height:number|null};
const SPEED=48; // pixels per second

/** Logos sit directly on the page at one height. They stay still when they fit, and glide in a single line when they do not. */
export function CollaboratorStrip({items}:{items:StripLogo[]}){
  const viewport=useRef<HTMLDivElement>(null),first=useRef<HTMLUListElement>(null),[moving,setMoving]=useState(false),[seconds,setSeconds]=useState(30);
  useEffect(()=>{
    const measure=()=>{
      const box=viewport.current,set=first.current;if(!box||!set)return;
      // The first list is always one full set; a second copy is only added while moving.
      const tail=parseFloat(getComputedStyle(set).paddingRight)||0,width=set.scrollWidth,overflow=width-tail>box.clientWidth+1;setMoving(overflow);setSeconds(Math.max(12,Math.round(set.scrollWidth/SPEED)));
    };
    measure();const observer=new ResizeObserver(measure);if(viewport.current)observer.observe(viewport.current);
    // Logos load after the first measure and change the set's width.
    const images=[...viewport.current?.querySelectorAll('img')||[]];images.forEach(image=>image.addEventListener('load',measure));
    return()=>{observer.disconnect();images.forEach(image=>image.removeEventListener('load',measure));};
  },[items]);
  const list=(copy:boolean)=><ul role="list" className="collab-set" ref={copy?undefined:first} aria-hidden={copy||undefined}>
    {items.map((item,index)=><li key={item.href+':'+index}>
      <a href={item.href} target="_blank" rel="noopener noreferrer" tabIndex={copy?-1:undefined} aria-label={item.name+' (opens in a new tab)'} className="collab-logo">
        <img src={item.src} alt={copy?'':item.name} width={item.width||undefined} height={item.height||undefined} loading="lazy" decoding="async"/>
      </a>
    </li>)}
  </ul>;
  return <div ref={viewport} className={'collab-viewport'+(moving?' is-moving':'')} style={{'--collab-seconds':seconds+'s'} as React.CSSProperties}>
    <div className="collab-track">{list(false)}{moving&&list(true)}</div>
  </div>;
}
