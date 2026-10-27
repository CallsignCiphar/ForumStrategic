import {type RichNode,validateDoc,docText,docToBlocks} from '@/lib/richtext';
import {sanitizeInline,stripTags} from '@/lib/sanitize';
import {bad} from './http';
const nodes=new Set(['doc','paragraph','bulletList','listItem','hardBreak','text']),marks=new Set(['bold','italic','link']);
export function newsroomSummary(summary:string,raw?:unknown){
 if(raw){let doc:RichNode;try{doc=validateDoc(raw);}catch(e){throw bad((e as Error).message,'summary');}if(JSON.stringify(doc).length>20000)throw bad('Keep the summary to 800 characters.','summary');
  const walk=(n:RichNode)=>{if(!nodes.has(n.type)||(n.marks||[]).some(m=>!marks.has(m.type)))throw bad('Summaries support paragraphs, bold, italic, links and bullet lists.','summary');for(const child of n.content||[])walk(child);};walk(doc);
  const text=docText(doc).trim();if(text.length<30||text.length>800)throw bad('Use 30–800 characters for the summary.','summary');
  const html=docToBlocks(doc,()=>null).map(b=>b.type==='paragraph'?`<p>${sanitizeInline(b.html)}</p>`:b.type==='list'?`<ul>${b.items.map(i=>`<li>${sanitizeInline(i.html)}</li>`).join('')}</ul>`:'').join('');return {summary:html,summaryDoc:doc as unknown as Record<string,unknown>};
 }
 const html=sanitizeInline(summary),length=stripTags(html).trim().length;if(length<30||length>800)throw bad('Use 30–800 characters for the summary.','summary');return {summary:html,summaryDoc:null};
}
export function publicNewsroomSummary(row:{summary:string;summaryDoc?:unknown}){return row.summaryDoc?newsroomSummary(row.summary,row.summaryDoc).summary:sanitizeInline(row.summary);}
