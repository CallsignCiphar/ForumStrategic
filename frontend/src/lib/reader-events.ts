import {browserConsent} from './consent';
export type ReaderInteraction='share_click'|'pdf_download'|'video_play'|'globe_point_click'|'globe_filter'|'ticker_click'|'search'|'form_submit';
export type ReaderEvent={kind:ReaderInteraction;value:string;resultCount?:number;targetPath?:string};
type Pending={key:string;chosenAt:number;event:ReaderEvent};
let listener:{key:string;chosenAt:number;consume:(event:ReaderEvent)=>void}|null=null;
let pending:Pending[]=[];
function consent(){try{return browserConsent();}catch{return null;}}
function navigationKey(){return location.pathname+'?'+new URLSearchParams(location.search).toString();}
/** A bounded memory queue covers child effects that run before the layout tracker.
 * Nothing is stored or transmitted here. Consent and navigation must still match
 * when the tracker subscribes, including after withdrawal and renewed consent. */
export function readerEvent(kind:ReaderInteraction,value='',resultCount?:number,targetPath?:string){
 if(typeof window==='undefined'||new URLSearchParams(location.search).has('cmsPreview'))return;
 const record=consent();if(!record?.analytics){pending=[];return;}
 const key=navigationKey(),chosenAt=record.chosenAt,event={kind,value,resultCount,targetPath};
 if(listener?.key===key&&listener.chosenAt===chosenAt){listener.consume(event);return;}
 pending=[...pending.filter(p=>p.key===key&&p.chosenAt===chosenAt),{key,chosenAt,event}].slice(-20);
}
export function subscribeReaderEvents(key:string,chosenAt:number,consume:(event:ReaderEvent)=>void){
 const current={key,chosenAt,consume};listener=current;
 const record=consent(),queued=pending;pending=[];
 if(record?.analytics&&record.chosenAt===chosenAt)for(const item of queued)if(item.key===key&&item.chosenAt===chosenAt)consume(item.event);
 return()=>{if(listener===current)listener=null;pending=pending.filter(item=>item.key!==key||item.chosenAt!==chosenAt);};
}
