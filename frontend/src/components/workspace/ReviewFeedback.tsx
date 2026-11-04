"use client";
import { RichEditor,type JSONContent } from "@psf/editor";
export type PassageComment={id:string;block:number;start:number;end:number;quote:string;section:string;comment:string};
export function PassageQuote({quote}:{quote:string}){
 if(quote.length<=360)return <blockquote>{quote}</blockquote>;
 return <details className="review-passage-quote"><summary><span>{quote.slice(0,180).trimEnd()}…</span><span className="review-passage-toggle">Read full quoted passage</span></summary><blockquote>{quote}</blockquote></details>;
}
export function ReviewFeedback({body,doc,comments=[]}:{body:string|null;doc?:JSONContent|null;comments?:PassageComment[]}){
 return <div className="review-feedback">{doc?<RichEditor content={doc} onChange={()=>{}} pickImage={async()=>null} readOnly label="Review feedback"/>:<p className="preserve-lines">{body||"No written feedback supplied."}</p>}{comments.length>0&&<section><h4>Passage comments</h4><ol className="review-passage-list">{comments.map(c=><li key={c.id}><small>{c.section}</small><PassageQuote quote={c.quote}/><p className="preserve-lines">{c.comment}</p></li>)}</ol></section>}</div>;
}
