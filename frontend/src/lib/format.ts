const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Karachi" });

const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];
const pakistanClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Karachi', day: '2-digit', month: '2-digit', year: 'numeric',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

function pakistanDateParts(value: string | Date): Record<string, string> {
  const parts: Record<string, string> = {};
  for (const part of pakistanClock.formatToParts(new Date(value))) parts[part.type] = part.value;
  return parts;
}

function shortPakistanDate(parts: Record<string, string>, omitYear: boolean, paddedDay = false): string {
  const day = paddedDay ? parts.day : String(Number(parts.day));
  const month = shortMonths[Number(parts.month) - 1];
  return omitYear ? `${day} ${month}` : `${day} ${month} ${parts.year}`;
}

/** Join the numeric parts explicitly because ICU's date/time separator differs between Node and Safari. */
export function formatPakistanDateTime(
  value: string | Date,
  options: { seconds?: boolean; omitYear?: boolean } = {},
): string {
  const parts = pakistanDateParts(value);
  const date = shortPakistanDate(parts, options.omitYear === true, options.seconds);
  const time = options.seconds ? `${parts.hour}:${parts.minute}:${parts.second}` : `${parts.hour}:${parts.minute}`;
  return `${date}, ${time}`;
}

export function formatDate(iso: string): string {
  return dateFmt.format(new Date(iso));
}

export function formatShortDate(value: string | Date, omitYear = false): string {
  return shortPakistanDate(pakistanDateParts(value), omitYear);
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
 const parts=(value:string)=>{
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
  const date=new Date(value+'T12:00:00Z');
  if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value)return null;
  return {year:value.slice(0,4),month:shortMonths[Number(value.slice(5,7))-1],day:String(Number(value.slice(8,10)))};
 };
 const a=parts(from),b=parts(to);if(!a||!b)return from+' – '+to;
 if(from===to)return `${a.day} ${a.month} ${a.year}`;
 if(a.year===b.year&&a.month===b.month)return `${a.day} – ${b.day} ${b.month} ${b.year}`;
 if(a.year===b.year)return `${a.day} ${a.month} – ${b.day} ${b.month} ${b.year}`;
 return `${a.day} ${a.month} ${a.year} – ${b.day} ${b.month} ${b.year}`;
}
