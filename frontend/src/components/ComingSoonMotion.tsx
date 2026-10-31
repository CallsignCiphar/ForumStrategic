"use client";
import {useEffect,useRef,useState} from 'react';

/** Only presentation state; no storage, network, account or launch-setting mutation. */
export function ComingSoonMotion(){
 const button=useRef<HTMLButtonElement>(null);
 const [ready,setReady]=useState(false),[paused,setPaused]=useState(false),[reduced,setReduced]=useState(false),[background,setBackground]=useState(false);
 useEffect(()=>{
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const connection=(navigator as Navigator&{connection?:{saveData?:boolean}}).connection;
  const preferences=()=>setReduced(media.matches),visibility=()=>setBackground(document.hidden);
  preferences();visibility();setPaused(connection?.saveData===true);setReady(true);
  media.addEventListener('change',preferences);document.addEventListener('visibilitychange',visibility);
  return()=>{media.removeEventListener('change',preferences);document.removeEventListener('visibilitychange',visibility);};
 },[]);
 useEffect(()=>{
  const announcement=button.current?.closest<HTMLElement>('.prelaunch-announcement');if(!announcement)return;
  announcement.dataset.motion=ready&&!paused&&!reduced&&!background?'running':'paused';
  return()=>{announcement.dataset.motion='paused';};
 },[ready,paused,reduced,background]);
 return <div className="motion-controls"><button ref={button} type="button" className="motion-toggle" hidden={!ready} disabled={reduced} aria-controls="launch-announcement" aria-pressed={paused||reduced} onClick={()=>setPaused(value=>!value)}><span aria-hidden="true">{paused||reduced?'▶':'Ⅱ'}</span>{reduced?'Reduced motion enabled':paused?'Resume animation':'Pause animation'}</button></div>;
}
