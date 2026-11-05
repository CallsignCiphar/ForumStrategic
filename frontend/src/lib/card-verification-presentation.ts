import type {VerificationView} from './card-verification';
export const CARD_VERIFICATION_INTRO={title:'ID card verification',description:'Scan the QR code on a PSF card to check its current status.'};
export const VERIFICATION_SCAN_PATHS=['M4 7V4h3m10 0h3v3M4 17v3h3m10 0h3v-3','M8 8h3v3H8zm5 0h3v3h-3zM8 13h3v3H8zm5 0h1v1h2v2h-3z'];
const STATUS_PATHS={active:['m7 12 3 3 7-7'],inactive:['m8 8 8 8m0-8-8 8'],unknown:['M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2-3 4m0 3h.01'],limited:['M12 7v5l3 2'],unavailable:['M12 7v6m0 4h.01']} as const;
/** Presentation only: real verified state is supplied by the minimal backend projection. */
export function cardVerificationPresentation(result:VerificationView,fields:Record<string,unknown>){
 const card=result.state==='active'||result.state==='inactive'?result:null;
 const text=(key:string)=>typeof fields[key]==='string'?fields[key] as string:'';
 return{state:result.state,card,title:text(result.state+'Title')||'Card verification',message:text(result.state+'Body'),paths:STATUS_PATHS[result.state],checked:card?new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Karachi'}).format(new Date(card.verifiedAt))+' PKT':''};
}
