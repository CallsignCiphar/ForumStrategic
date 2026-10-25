"use client";
import { RichEditor,type JSONContent } from "@psf/editor";
export type PassageComment={id:string;block:number;start:number;end:number;quote:string;section:string;comment:string};
export function ReviewFeedback({body,doc,comments=[]}:{body:string|null;doc?:JSONContent|null;comments?:PassageComment[]}){
 return <div className="review-feedback">{doc?<RichEditor content={doc} onChange={()=>{}} pickImage={async()=>null} readOnly label="Review feedback"/>:<p className="preserve-lines">{body||"No written feedback supplied."}</p>}{comments.length>0&&<section><h4>Passage comments</h4><ol className="review-passage-list">{comments.map(c=><li key={c.id}><small>{c.section}</small><blockquote>{c.quote}</blockquote><p className="preserve-lines">{c.comment}</p></li>)}</ol></section>}</div>;
}
