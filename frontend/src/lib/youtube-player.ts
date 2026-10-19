type Player = { destroy():void };
type YouTubeApi = { Player:new(element:HTMLIFrameElement,options:{events:{onReady:()=>void;onStateChange:(event:{data:number})=>void;onError:()=>void}})=>Player };
declare global { interface Window { YT?:YouTubeApi; onYouTubeIframeAPIReady?:()=>void } }
let pending:Promise<YouTubeApi>|null=null;
/** Called only inside the consent boundary. Playback events come from the official player API. */
export function loadYouTubeApi():Promise<YouTubeApi>{
 if(window.YT?.Player)return Promise.resolve(window.YT);
 if(pending)return pending;
 pending=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.async=true;script.referrerPolicy='strict-origin-when-cross-origin';
  const previous=window.onYouTubeIframeAPIReady;
  const fail=()=>{clearTimeout(timer);script.remove();window.onYouTubeIframeAPIReady=previous;pending=null;reject(Error('YouTube player could not be loaded.'));};
  const timer=window.setTimeout(fail,8000);script.onerror=fail;
  window.onYouTubeIframeAPIReady=()=>{if(!window.YT?.Player){fail();return;}clearTimeout(timer);window.onYouTubeIframeAPIReady=previous;previous?.();resolve(window.YT);};
  document.head.append(script);
 });
 return pending;
}
