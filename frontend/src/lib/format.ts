const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Karachi" });
const shortFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Karachi" });

export function formatDate(iso: string): string {
  return dateFmt.format(new Date(iso));
}

export function formatShortDate(iso: string): string {
  return shortFmt.format(new Date(iso));
}

/** True when an update is meaningful enough to show (more than a day after publication). */
export function wasUpdated(published: string, modified: string): boolean {
  return new Date(modified).getTime() - new Date(published).getTime() > 24 * 60 * 60 * 1000;
}

export function escapeXml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

const monthYearFmt = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "Asia/Karachi" });
export function formatMonthYear(iso: string): string {
  return monthYearFmt.format(new Date(iso));
}

/** Stable date-only range text: ICU formatRange spacing varies between server and browser engines. */
export function formatDateRange(from:string,to:string):string{
 const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sept','Oct','Nov','Dec'];
 const parts=(value:string)=>{
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
  const date=new Date(value+'T12:00:00Z');
  if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value)return null;
  return {year:value.slice(0,4),month:months[Number(value.slice(5,7))-1],day:String(Number(value.slice(8,10)))};
 };
 const a=parts(from),b=parts(to);if(!a||!b)return from+' – '+to;
 if(from===to)return `${a.day} ${a.month} ${a.year}`;
 if(a.year===b.year&&a.month===b.month)return `${a.day} – ${b.day} ${b.month} ${b.year}`;
 if(a.year===b.year)return `${a.day} ${a.month} – ${b.day} ${b.month} ${b.year}`;
 return `${a.day} ${a.month} ${a.year} – ${b.day} ${b.month} ${b.year}`;
}
