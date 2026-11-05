import { z } from "zod";
import { docText,type RichNode } from "@/lib/richtext";
import { parseDocument } from "./submission-document";
import { bad } from "./http";

export const NewScreening=z.object({inScope:z.literal(true),formatting:z.literal(true),references:z.literal(true),wordCount:z.literal(true)});
export const Screening=z.object({inScope:z.literal(true),anonymised:z.literal(true),formatting:z.literal(true),references:z.literal(true),wordCount:z.literal(true)});
export const PassageInput=z.object({id:z.uuid(),block:z.number().int().min(0).max(20000),start:z.number().int().min(0).max(120000),end:z.number().int().positive().max(120000),comment:z.string().trim().min(5).max(3000)});
export function reviewFeedback(value:unknown,plain:string){
 if(value==null)return {doc:null,text:plain};
 const result=parseDocument(value);
 const allowed=new Set(["doc","paragraph","heading","text","hardBreak","bulletList","orderedList","listItem","blockquote","horizontalRule"]);
 const visit=(n:RichNode)=>{if(!allowed.has(n.type))throw bad("Review feedback supports text, headings, lists and quotations only.");n.content?.forEach(visit);};visit(result.doc);
 if(result.body.length>20000)throw bad("Keep review feedback within 20,000 characters.");
 return {doc:result.doc,text:result.body.trim()};
}
/** Block ordinals follow the editor's textblocks, including paragraphs inside lists and tables. */
export function resolvePassageComments(items:z.infer<typeof PassageInput>[],doc:unknown,body:string){
 const blocks:{text:string;section:string}[]=[];let section="Manuscript";
 const walk=(node:RichNode)=>{if(node.type==="heading")section=docText(node).trim().slice(0,200);if(["paragraph","heading"].includes(node.type))blocks.push({text:docText(node),section});else node.content?.forEach(walk);};
 if(doc)walk(doc as RichNode);else body.split(/\n\s*\n/).forEach(text=>blocks.push({text,section}));
 if(new Set(items.map(i=>i.id)).size!==items.length)throw bad("Each passage comment must have its own identifier.");
 return items.map(item=>{const block=blocks[item.block];if(!block||item.end<=item.start||item.end>block.text.length||item.end-item.start>2000)throw bad("A comment no longer matches this manuscript version. Select the passage again.");const quote=block.text.slice(item.start,item.end);if(!quote.trim())throw bad("Choose a passage containing text.");return {...item,quote,section:block.section};});
}
