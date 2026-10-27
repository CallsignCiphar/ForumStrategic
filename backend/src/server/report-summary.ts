import {z} from 'zod';
import {validateDoc,docText,type RichNode} from '@/lib/richtext';
import {bad} from './http';
const nodes=new Set(['doc','paragraph','bulletList','orderedList','listItem','hardBreak','text']),marks=new Set(['bold','italic','link']);
/** A summary cannot carry uploads, embeds, private references or arbitrary HTML. */
export const ReportSummaryDoc=z.unknown().nullable().transform((raw,ctx):RichNode|null=>{
 if(raw===null)return null;
 try{
  const doc=validateDoc(raw);
  if(JSON.stringify(doc).length>50000||docText(doc).trim().length>5000)throw Error('Keep the executive summary within 5,000 characters.');
  const walk=(n:RichNode)=>{if(!nodes.has(n.type)||(n.marks||[]).some(m=>!marks.has(m.type)))throw Error('Executive summaries support paragraphs, bold, italic, links and lists.');for(const child of n.content||[])walk(child);};walk(doc);return doc;
 }catch(e){ctx.addIssue({code:'custom',message:(e as Error).message});return z.NEVER;}
});
export function reportSummaryText(type:string,summary:string,details:Record<string,unknown>){
 if(!details.summaryDoc)return summary;
 if(!['Report','OSINT report'].includes(type))throw bad('Formatted executive summaries are available only for reports.','summaryDoc');
 return docText(ReportSummaryDoc.parse(details.summaryDoc)!).trim();
}
