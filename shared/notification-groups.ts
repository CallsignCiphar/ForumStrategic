/** Group the actual current page using the API snapshot's PKT calendar day, not the reader's clock. */
const dayFormat=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Asia/Karachi'});
const day=(value:string)=>{const parsed=new Date(value);return Number.isFinite(parsed.getTime())?dayFormat.format(parsed):'';};
export function notificationGroups<T extends {createdAt:string}>(items:T[],asOf:string):{key:string;label:string;items:T[]}[]{
 const current=day(asOf),previous=current?day(new Date(new Date(asOf).getTime()-86400000).toISOString()):'';
 const bucket=(item:T)=>current&&day(item.createdAt)===current?'today':previous&&day(item.createdAt)===previous?'yesterday':'earlier';
 return ([['today','Today'],['yesterday','Yesterday'],['earlier','Earlier']] as const).map(([key,label])=>({key,label,items:items.filter(item=>bucket(item)===key)})).filter(group=>group.items.length);
}
