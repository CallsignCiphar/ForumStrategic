import {formatPakistanDateTime,formatShortDate} from '@/lib/format';

const kinds={corrections:{label:'Correction',tone:'violet'},advertise:{label:'Advertise',tone:'blue'},copyright:{label:'Copyright',tone:'red'},contact:{label:'Contact',tone:'grey'}} as const;
export const inboxKind=(source:keyof typeof kinds)=>kinds[source];
const day=(date:Date)=>date.toLocaleDateString('en-CA',{timeZone:'Asia/Karachi'});
/** Time today, "Yesterday", otherwise a short date. All in Pakistan time. */
export function inboxListTime(value:string,now=new Date()){
 const date=new Date(value),received=day(date);
 if(received===day(now))return formatPakistanDateTime(date).split(', ').pop()!;
 if(received===day(new Date(now.getTime()-86400000)))return 'Yesterday';
 return formatShortDate(date,received.slice(0,4)===day(now).slice(0,4));
}
