/** Small formatting helpers shared by the prototype-style lists. */
export const initials=(name:string)=>name.trim().split(/\s+/).slice(0,2).map(part=>part.charAt(0).toUpperCase()).join('');
const pakistanDay=(value:string|Date)=>Date.parse(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi'}).format(new Date(value))+'T00:00:00Z');
/** Whole calendar days in Pakistan since a moment. */
export const daysSince=(value:string,now=new Date())=>Math.max(0,Math.round((pakistanDay(now)-pakistanDay(value))/86400000));
/** Monday to Friday days that have passed since a moment. */
export function workingDaysSince(value:string,now=new Date()){
 let count=0;const end=pakistanDay(now);
 for(let day=pakistanDay(value)+86400000;day<=end;day+=86400000){const weekday=new Date(day).getUTCDay();if(weekday&&weekday!==6)count++;}
 return count;
}
