'use client';

import {useEffect,useRef,useState} from 'react';
import Image from 'next/image';

export function ComingSoonFilm(){
  const player=useRef<HTMLVideoElement>(null);
  const [ready,setReady]=useState(false),[playing,setPlaying]=useState(false),[restricted,setRestricted]=useState(true),[failed,setFailed]=useState(false);
  useEffect(()=>{
    const video=player.current;if(!video)return;
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    const connection=(navigator as Navigator&{connection?:{saveData?:boolean}}).connection;
    const limitMotion=()=>{const limit=motion.matches||connection?.saveData===true;setRestricted(limit);if(limit)video.pause();};
    limitMotion();setReady(true);
    // Start only after checking preferences. A poster and native controls work without JS.
    if(!motion.matches&&!connection?.saveData)void video.play().catch(()=>setPlaying(false));
    const background=()=>{if(document.hidden)video.pause();};
    motion.addEventListener('change',limitMotion);document.addEventListener('visibilitychange',background);
    return()=>{motion.removeEventListener('change',limitMotion);document.removeEventListener('visibilitychange',background);video.pause();};
  },[]);
  const toggle=()=>{
    const video=player.current;if(!video)return;
    if(!video.paused){video.pause();return;}
    if(failed){setFailed(false);video.load();}
    void video.play().catch(()=>{setPlaying(false);setFailed(true);});
  };
  return <>
    <div className="prelaunch-film-frame"><video ref={player} id="launch-film" hidden={failed} width={1080} height={1920} src="/brand/psf-coming-soon-3fd95e43.mp4" poster="/brand/psf-coming-soon-3fd95e43.jpg" muted playsInline preload="none" controls={!ready} loop={ready&&!restricted} aria-label="Pakistan Strategic Forum coming soon film" aria-describedby="launch-film-description" onPlay={()=>{setPlaying(true);setFailed(false);}} onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)} onError={()=>{setPlaying(false);setFailed(true);}}>Pakistan Strategic Forum is coming soon.</video>{failed&&<Image src="/brand/psf-coming-soon-3fd95e43.jpg" alt="Pakistan Strategic Forum. A new era of strategic thinking in Pakistan. Coming soon." width={540} height={960} unoptimized loading="eager"/>}</div>
    <div className="prelaunch-film-controls">
      {ready&&<button type="button" className="prelaunch-play" aria-controls="launch-film" aria-label={failed?'Retry coming soon animation':playing?'Pause coming soon animation':'Play coming soon animation'} onClick={toggle}><span aria-hidden="true">{playing?'Ⅱ':'▶'}</span>{failed?'Retry film':playing?'Pause':'Play'}</button>}
      <a className="prelaunch-follow" href="https://www.youtube.com/@pakistanstrategicforum" target="_blank" rel="noopener noreferrer">Follow PSF <span aria-hidden="true">↗</span><span className="sr-only"> on YouTube (opens in a new tab)</span></a>
      <p className={failed?'prelaunch-film-error':'sr-only'} role="status">{failed?'The animation could not play. The announcement is shown as a still image.':''}</p>
    </div>
  </>;
}
