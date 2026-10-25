/** Group the actual current page using the API snapshot's PKT calendar day, not the reader's clock. */
const dayFormat=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Asia/Karachi'});
const dateFormat=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Karachi'});
const day=(value:string)=>{const parsed=new Date(value);return Number.isFinite(parsed.getTime())?dayFormat.format(parsed):'';};
export function notificationGroups<T extends {createdAt:string}>(items:T[],asOf:string):{key:string;label:string;items:T[]}[]{
 const current=day(asOf),today=items.filter(item=>current&&day(item.createdAt)===current),earlier=items.filter(item=>!current||day(item.createdAt)!==current);
 return [...today.length?[{key:'today',label:'Today · '+dateFormat.format(new Date(asOf)),items:today}]:[],...earlier.length?[{key:'earlier',label:'Earlier',items:earlier}]:[]];
}
