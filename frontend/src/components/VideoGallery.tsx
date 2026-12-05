"use client";
import {useEffect,useRef,useState} from 'react';
import {Clock, Play, ExternalLink, RefreshCw, X} from 'lucide-react';
import type {PublicVideo,PublicVideoFeed} from '@psf/contracts';
import {ConsentGate} from './CookieConsent';
import {PublicationDate} from './PublicationSettings';
import {WorkspaceDialog} from './workspace/WorkspaceDialog';
import {CopyLink} from './CopyLink';
import {loadYouTubeApi} from '@/lib/youtube-player';
import {readerEvent} from '@/lib/reader-events';
export const videoDuration=(n:number)=>n>=3600?`${Math.floor(n/3600)}:${String(Math.floor(n%3600/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`:`${Math.floor(n/60)}:${String(n%60).padStart(2,'0')}`;
function VideoThumbnail({video,featured=false}:{video:PublicVideo;featured?:boolean}){const [failed,setFailed]=useState(false);return <span className="video-thumbnail">{!failed&&<img src={video.thumbnailUrl} alt="" width={480} height={270} loading="lazy" onError={()=>setFailed(true)}/>}<span className="video-play" aria-hidden><Play size={featured?32:24} fill="currentColor"/></span>{!featured&&video.durationSeconds>0&&<span className="video-duration">{videoDuration(video.durationSeconds)}</span>}<span className="sr-only">Play video</span></span>;}
export function YouTubePlayer({video,measure=false}:{video:Pick<PublicVideo,"id"|"title">;measure?:boolean}){
 const host=useRef<HTMLDivElement>(null),[loaded,setLoaded]=useState(false),[failed,setFailed]=useState(false);
 useEffect(()=>{
  if(failed)return;
  let cancelled=false,player:{destroy():void}|undefined,played=false;
  const timer=window.setTimeout(()=>{if(!cancelled)setFailed(true);},12000);
  void loadYouTubeApi().then(api=>{
   if(cancelled||!host.current)return;
   const frame=document.createElement('iframe');frame.title=video.title;frame.src='https://www.youtube-nocookie.com/embed/'+video.id+'?'+new URLSearchParams({enablejsapi:'1',origin:window.location.origin,rel:'0',playsinline:'1',cc_load_policy:'1'});
   frame.allow='encrypted-media; picture-in-picture; fullscreen';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation');host.current.append(frame);
   player=new api.Player(frame,{events:{onReady:()=>{if(!cancelled){clearTimeout(timer);setLoaded(true);}},onStateChange:event=>{if(!cancelled&&!played&&event.data===1){played=true;if(measure)readerEvent('video_play',video.id);}},onError:()=>{if(!cancelled){clearTimeout(timer);setFailed(true);}}}});
  }).catch(()=>{if(!cancelled){clearTimeout(timer);setFailed(true);}});
  return()=>{cancelled=true;clearTimeout(timer);try{player?.destroy();}catch{/* The dialog may already have detached the frame. */}};
 },[video.id,video.title,failed,measure]);
 if(failed)return <div className="video-unavailable" role="status"><p>The player could not be loaded. You can watch this video on YouTube.</p></div>;
 return <div ref={host} className="video-player">{!loaded&&<p role="status">Loading video…</p>}</div>;
}
function VideoDialog({video,trigger,onClose}:{video:PublicVideo;trigger:HTMLElement|null;onClose:()=>void}){
 return <WorkspaceDialog showClose={false} title={video.title} onClose={onClose} trigger={trigger} className="video-player-dialog">
  <button className="video-player-dismiss" type="button" aria-label="Close video" data-dialog-initial-focus onClick={onClose}><X size={20} aria-hidden/></button>
  <div className="workspace-modal-body video-dialog">
   {video.embeddable?<ConsentGate category="video" provider="YouTube"><YouTubePlayer video={video} measure/></ConsentGate>:<div className="video-unavailable"><p>This video is available to watch on YouTube.</p></div>}
   <p className="video-player-title">{video.title}</p>
   <p className="video-description">{video.description.slice(0,1500)}</p>
   <p className="video-meta"><PublicationDate value={video.publishedAt}/></p>
  </div>
  <div className="workspace-modal-actions video-dialog-actions">
   <a className="btn btn-primary" href={video.url} target="_blank" rel="noopener noreferrer">Watch on YouTube <ExternalLink size={16} aria-hidden/></a>
   <CopyLink url={video.url}/><button className="btn btn-outline" data-dialog-cancel onClick={onClose}>Close video</button>
  </div>
 </WorkspaceDialog>;
}
export function VideoCards({items,gridClassName="video-grid"}:{items:PublicVideo[];gridClassName?:string}){
 const [selected,setSelected]=useState<PublicVideo|null>(null),trigger=useRef<HTMLElement|null>(null);
 const open=(event:React.MouseEvent<HTMLButtonElement>,video:PublicVideo)=>{trigger.current=event.currentTarget;setSelected(video);};
 return <>
  <div className={gridClassName}>{items.map(video=><article key={video.id} className="video-card" id={video.id}>
   <button type="button" className="video-card-trigger" aria-label={'Play '+video.title} onClick={event=>open(event,video)}>
    <VideoThumbnail video={video}/>
    <span className="video-card-title">{video.title}</span>
    <span className="video-meta"><Clock size={14} aria-hidden/><time dateTime={video.publishedAt}><PublicationDate value={video.publishedAt} compact/></time>
     {video.viewCount!==null&&<span>· {video.viewCount.toLocaleString('en-GB')} YouTube {video.viewCount===1?'view':'views'}</span>}
    </span>
   </button>
  </article>)}</div>
  {selected&&<VideoDialog video={selected} trigger={trigger.current} onClose={()=>setSelected(null)}/>}
 </>;
}
function VideoSpotlight({video}:{video:PublicVideo}){const [open,setOpen]=useState(false),trigger=useRef<HTMLButtonElement>(null);return <section className="video-spotlight" aria-labelledby="featured-video-title"><button ref={trigger} className="video-feature-button" onClick={()=>setOpen(true)} aria-label={'Play featured video: '+video.title}><VideoThumbnail video={video} featured/><span className="video-feature-copy"><span className="eyebrow">Featured</span><span id="featured-video-title" className="video-feature-title">{video.title}</span><span className="video-feature-description">{video.description.slice(0,280)}</span><span className="video-feature-meta"><PublicationDate value={video.publishedAt} compact/>{video.durationSeconds>0&&<> · {videoDuration(video.durationSeconds)}</>}</span></span></button>{open&&<VideoDialog video={video} trigger={trigger.current} onClose={()=>setOpen(false)}/>}</section>;}
export function VideoGallery({initial}:{initial:PublicVideoFeed}){
 const [feed,setFeed]=useState(initial),[items,setItems]=useState(initial.items),[busy,setBusy]=useState(false),[error,setError]=useState(''),[added,setAdded]=useState(0);const request=useRef<AbortController|null>(null),firstNew=useRef<HTMLDivElement>(null),errorRef=useRef<HTMLParagraphElement>(null);
 useEffect(()=>()=>request.current?.abort(),[]);useEffect(()=>{if(added)firstNew.current?.focus();},[added]);useEffect(()=>{if(error)errorRef.current?.focus();},[error]);
 async function more(){if(busy)return;setBusy(true);setError('');const controller=new AbortController();request.current=controller;try{const response=await fetch('/api/v1/videos?'+new URLSearchParams({page:String(feed.page+1)}),{cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(12000)])});if(!response.ok)throw Error('More videos could not be loaded. Please try again.');const next:PublicVideoFeed=await response.json();if(controller.signal.aborted)return;const fresh=next.items.filter(v=>!items.some(p=>p.id===v.id));setAdded(fresh.length?items.length:0);setItems(previous=>[...previous,...fresh]);setFeed(next);}catch(e){if(!controller.signal.aborted)setError(e instanceof Error&&e.name==='TimeoutError'?'The request took too long. Please try again.':(e as Error).message);}finally{if(!controller.signal.aborted)setBusy(false);}}
 return <div className="container-site videos-body">{initial.featured&&<VideoSpotlight video={initial.featured}/>}<section aria-labelledby="video-list-title"><h2 id="video-list-title">Latest from our channel</h2>{items.length?<><VideoCards items={added?items.slice(0,added):items}/>{added>0&&<div ref={firstNew} tabIndex={-1} aria-label="More videos loaded"><VideoCards items={items.slice(added)}/></div>}</>:<div className="video-empty"><h3>Watch PSF on YouTube</h3><p>Explore analysis, interviews and discussions on PSF’s official YouTube channel.</p>{initial.channelUrl&&<a className="btn btn-outline" href={initial.channelUrl} target="_blank" rel="noopener noreferrer" aria-label="Watch PSF on YouTube (opens in a new tab)">Watch on YouTube<ExternalLink size={16}/></a>}</div>}{error&&<p ref={errorRef} className="auth-error" tabIndex={-1} role="alert">{error}</p>}{feed.page<feed.pageCount&&<button className="video-load-more min-h-12 px-6 rounded-full bg-white shadow-soft font-semibold text-brand-800 flex items-center gap-2 hover:shadow-lift" disabled={busy} aria-busy={busy} onClick={more}><RefreshCw size={16} aria-hidden/>{busy?'Loading…':error?'Retry loading videos':'Load more'}</button>}<p className="sr-only" role="status">Showing {items.length} of {feed.total} videos.</p></section></div>;
}
