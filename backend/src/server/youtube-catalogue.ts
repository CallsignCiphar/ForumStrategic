import {z} from 'zod';
const text=z.string();
const Video=z.object({id:z.string().regex(/^[A-Za-z0-9_-]{11}$/),snippet:z.object({channelId:text,title:text,description:text.default(''),publishedAt:z.iso.datetime()}),contentDetails:z.object({duration:text}),statistics:z.object({viewCount:text.optional()}).optional(),status:z.object({privacyStatus:text,embeddable:z.boolean().default(false),madeForKids:z.boolean().optional()})});
const Playlist=z.object({id:z.string().regex(/^[A-Za-z0-9_-]{10,80}$/),snippet:z.object({channelId:text,title:text,description:text.default('')})});
export type SyncedVideo={id:string;channelId:string;title:string;description:string;publishedAt:Date;durationSeconds:number;thumbnailUrl:string;viewCount:number|null;playlistIds:string[];embeddable:boolean};
export type YoutubeCatalogue={videos:SyncedVideo[];playlists:{id:string;channelId:string;title:string;description:string;position:number}[]};
export function durationSeconds(value:string){const m=value.match(/^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);if(!m)throw Error('Unsupported video duration.');const n=Number(m[1]||0)*86400+Number(m[2]||0)*3600+Number(m[3]||0)*60+Number(m[4]||0);if(!Number.isSafeInteger(n)||n>2147483647)throw Error('Unsupported video duration.');return n;}
/** Transport injection is limited to tests; production URLs and credentials never come from a request. */
export async function fetchYoutubeCatalogue(channelId:string,key:string,transport:typeof fetch=fetch):Promise<YoutubeCatalogue>{
 if(!/^UC[A-Za-z0-9_-]{22}$/.test(channelId)||!key)throw Error('YouTube is not configured.');
 const deadline=AbortSignal.timeout(90000);let requests=0;
 async function get(resource:'channels'|'playlists'|'playlistItems'|'videos',params:Record<string,string>){
  if(++requests>400)throw Error('The channel exceeds the safe synchronization limit.');
  const url=new URL('https://www.googleapis.com/youtube/v3/'+resource);url.search=new URLSearchParams(params).toString();
  let response:Response;try{response=await transport(url,{headers:{'X-Goog-Api-Key':key,Accept:'application/json'},signal:AbortSignal.any([deadline,AbortSignal.timeout(12000)]),redirect:'error'});}catch{throw Error('YouTube could not be reached.');}
  if(!response.ok)throw Error(response.status===403?'YouTube access or quota is unavailable.':'YouTube did not return a usable response.');
  const length=Number(response.headers.get('content-length')||0);if(length>5_000_000)throw Error('YouTube response is too large.');
  const raw=await response.text();if(raw.length>5_000_000)throw Error('YouTube response is too large.');
  try{return z.object({items:z.array(z.unknown()).max(50),nextPageToken:z.string().max(1000).optional()}).parse(JSON.parse(raw));}catch{throw Error('YouTube returned invalid metadata.');}
 }
 async function pages(resource:'playlists'|'playlistItems',params:Record<string,string>){const all:unknown[]=[],seen=new Set<string>();let token='';do{const page=await get(resource,{...params,maxResults:'50',...(token?{pageToken:token}:{})});all.push(...page.items);token=page.nextPageToken||'';if(token&&seen.has(token))throw Error('YouTube pagination repeated.');seen.add(token);}while(token);return all;}
 const channelResponse=await get('channels',{id:channelId,part:'contentDetails'});
 const channel=z.object({id:z.literal(channelId),contentDetails:z.object({relatedPlaylists:z.object({uploads:z.string().regex(/^[A-Za-z0-9_-]{10,80}$/)})})}).parse(channelResponse.items[0]);
 const uploads=await pages('playlistItems',{playlistId:channel.contentDetails.relatedPlaylists.uploads,part:'contentDetails'});
 const ids=[...new Set(uploads.map(x=>z.object({contentDetails:z.object({videoId:z.string().regex(/^[A-Za-z0-9_-]{11}$/)})}).parse(x).contentDetails.videoId))];
 const playlists=(await pages('playlists',{channelId,part:'snippet'})).map(x=>Playlist.parse(x)).filter(x=>x.snippet.channelId===channelId).map((x,position)=>({id:x.id,channelId,title:x.snippet.title.slice(0,200),description:x.snippet.description.slice(0,5000),position}));
 const membership=new Map(ids.map(id=>[id,[] as string[]]));
 for(const p of playlists){const items=await pages('playlistItems',{playlistId:p.id,part:'contentDetails'});for(const item of items){const v=z.object({contentDetails:z.object({videoId:z.string()})}).parse(item);membership.get(v.contentDetails.videoId)?.push(p.id);}}
 const videos:SyncedVideo[]=[];
 for(let i=0;i<ids.length;i+=50){const data=await get('videos',{id:ids.slice(i,i+50).join(','),part:'snippet,contentDetails,statistics,status'});for(const item of data.items){const v=Video.parse(item);if(!membership.has(v.id)||v.snippet.channelId!==channelId||v.status.privacyStatus!=='public')continue;const views=v.statistics?.viewCount?Number(v.statistics.viewCount):null;videos.push({id:v.id,channelId,title:v.snippet.title.slice(0,200),description:v.snippet.description.slice(0,10000),publishedAt:new Date(v.snippet.publishedAt),durationSeconds:durationSeconds(v.contentDetails.duration),thumbnailUrl:`https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`,viewCount:views!==null&&Number.isSafeInteger(views)&&views>=0?views:null,playlistIds:[...new Set(membership.get(v.id)!)],embeddable:v.status.embeddable&&v.status.madeForKids===false});}}
 return {videos,playlists};
}
