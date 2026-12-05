"use client";
import {useEffect,useRef,type ReactNode} from 'react';
import {ResearchBlock} from './ResearchComposition';
import type {JSONContent} from "@psf/editor";
import {documentText} from "@/lib/submissions";
import Link from "next/link";
import type { SubmissionDetails } from "@/lib/submissions";
import { PrivateFileField } from "./PrivateFileField";
export type ResearchProfile={name:string;email:string;profile:{title:string|null;affiliation:string|null;programme?:string|null;orcid:string|null}|null};
type Props={value:SubmissionDetails;onChange:<K extends keyof SubmissionDetails>(key:K,value:SubmissionDetails[K])=>void};
export function ResearchAuthors({value:d,onChange:set,profile,registered=false,children}:{profile:ResearchProfile;registered?:boolean;children?:ReactNode}&Props){
 const authors=d.coauthors||[],about=[profile.profile?.affiliation,profile.profile?.title||profile.profile?.programme].filter(Boolean).join(" · ");
 return <ResearchBlock title="Authors" id={registered?"draft-primary-author":"draft-authors"}>
  <div className="research-profile"><span className="research-initials" aria-hidden>{profile.name.split(/\s+/).filter(Boolean).map(word=>word[0]).slice(0,2).join("").toUpperCase()}</span><div><strong>{profile.name}</strong>{about?<span>{about}{!registered&&profile.profile?.orcid?" · ORCID "+profile.profile.orcid:""}</span>:<Link href="/portal/profile" target="_blank">Add your institution in your profile</Link>}</div><span className="research-pill">{!registered&&authors.some(a=>a.corresponding)?"You":"Corresponding author"}</span></div>
  {registered?<><h3>Co-authors</h3>{children}</>:<div className="auth-form"><label className="auth-check"><input type="radio" name="corresponding-author" checked={!authors.some(a=>a.corresponding)} onChange={()=>set("coauthors",authors.map(a=>({...a,corresponding:false})))}/>I am the corresponding author</label>{authors.map((a,i)=><fieldset className="research-author" key={i}><legend>Co-author {i+1}</legend><label>Full name<input value={a.name} maxLength={100} onChange={e=>set("coauthors",authors.map((x,n)=>n===i?{...x,name:e.target.value}:x))}/></label><label>Email<input type="email" value={a.email} maxLength={254} onChange={e=>set("coauthors",authors.map((x,n)=>n===i?{...x,email:e.target.value}:x))}/></label><label>Institution<input value={a.institution} maxLength={160} onChange={e=>set("coauthors",authors.map((x,n)=>n===i?{...x,institution:e.target.value}:x))}/></label><label>ORCID (optional)<input value={a.orcid||""} placeholder="0000-0002-1825-0097" onChange={e=>set("coauthors",authors.map((x,n)=>n===i?{...x,orcid:e.target.value}:x))}/></label><label className="auth-check"><input type="radio" name="corresponding-author" checked={!!a.corresponding} onChange={()=>set("coauthors",authors.map((x,n)=>({...x,corresponding:n===i})))}/>Corresponding author</label><button type="button" className="btn btn-ghost" onClick={()=>set("coauthors",authors.filter((_,n)=>n!==i))}>Remove co-author {i+1}</button></fieldset>)}<button type="button" className="btn btn-outline" disabled={authors.length>=8} onClick={()=>set("coauthors",[...authors,{name:"",email:"",institution:"",orcid:"",corresponding:false}])}>Add co-author</button><small>Up to eight co-authors. External researchers do not need a PSF account.</small></div>}
 </ResearchBlock>;
}
export function ResearchFiles({value:d,onChange:set,legacy=false}:Props&{legacy?:boolean}){
 const supplements=(d.supplementaryFileIds||[]).filter(Boolean);
 return <ResearchBlock title="Files" id="draft-files">
  <PrivateFileField row dropzone required allowRemove={false} label="Manuscript" purpose="research_manuscript" value={d.manuscriptFileId} onChange={id=>set("manuscriptFileId",id)} dropTitle="Drop the manuscript here or browse" dropHint="Up to 10 MB." helpText="DOCX or PDF, up to 10 MB."/>
  {legacy&&<PrivateFileField row dropzone purpose="research_title_page" value={d.titlePageFileId} onChange={id=>set("titlePageFileId",id)} dropTitle="Drop the title page here or browse" dropHint="Up to 10 MB."/>}
  <div className="research-supplements"><p className="document-label">Supplementary files</p>
   {supplements.length<5&&<PrivateFileField key={"new-"+supplements.length} dropzone purpose="research_supplement" label="Add a supplementary file" value={null} onChange={id=>{if(id)set("supplementaryFileIds",[...supplements,id]);}} dropTitle="Drop file here or browse" dropHint="Each file up to 10 MB." helpText=""/>}
   {supplements.map((id,i)=><div data-supplement key={id}><PrivateFileField row="list" purpose="research_supplement" label={"Supplementary file "+(i+1)} value={id} onChange={value=>{if(!value)set("supplementaryFileIds",supplements.filter((_,index)=>index!==i));}}/></div>)}
   <p className="editor-help">Optional. Data, appendices or figures. Up to 5 files, each up to 10 MB.</p>
  </div>
 </ResearchBlock>;
}

export function ResearchReviewers({value:d,onChange:set}:Props){
 const suggestions=d.suggestedReviewers||[],root=useRef<HTMLElement>(null),focus=useRef<number|null>(null);
 useEffect(()=>{if(focus.current===null)return;const fields=root.current?.querySelectorAll<HTMLFieldSetElement>('fieldset'),field=fields?.[Math.min(focus.current,(fields?.length||0)-1)];(field?.querySelector<HTMLInputElement>('input')||root.current?.querySelector<HTMLButtonElement>('[data-add-reviewer]'))?.focus();focus.current=null;},[suggestions.length]);
 return <section ref={root} className="workspace-panel auth-form" id="draft-reviewer-suggestions"><h2>Reviewer suggestions (optional)</h2><p>Suggest up to three researchers for the editors to consider. Editors choose and invite reviewers independently; adding a name here does not send an invitation.</p>{suggestions.map((person,index)=><fieldset className="research-author" key={index}><legend>Suggested reviewer {index+1}</legend><label>Full name<input id={`reviewer-suggestion-${index}-name`} value={person.name} maxLength={100} onChange={e=>set('suggestedReviewers',suggestions.map((p,i)=>i===index?{...p,name:e.target.value}:p))}/></label><label>Institution<input id={`reviewer-suggestion-${index}-institution`} value={person.institution} maxLength={160} onChange={e=>set('suggestedReviewers',suggestions.map((p,i)=>i===index?{...p,institution:e.target.value}:p))}/></label><label>Email<input type="email" id={`reviewer-suggestion-${index}-email`} value={person.email} maxLength={254} onChange={e=>set('suggestedReviewers',suggestions.map((p,i)=>i===index?{...p,email:e.target.value}:p))}/></label><button type="button" className="btn btn-ghost" onClick={()=>{focus.current=index;set('suggestedReviewers',suggestions.filter((_,i)=>i!==index));}}>Remove reviewer suggestion {index+1}</button></fieldset>)}<button type="button" data-add-reviewer className="btn btn-outline" disabled={suggestions.length>=3} onClick={()=>{focus.current=suggestions.length;set('suggestedReviewers',[...suggestions,{name:'',institution:'',email:''}]);}}>Add reviewer suggestion</button><label>Reviewers to exclude (optional)<textarea value={d.excludedReviewers||''} maxLength={1000} onChange={e=>set('excludedReviewers',e.target.value)}/><small>Give names and any conflicts of interest. Only authorised editorial staff can read this with your submission.</small></label></section>;
}
export function ResearchObjectList({doc}:{doc:JSONContent}){
 const figures:string[]=[],tables:string[]=[];
 function visit(node:JSONContent){if(node.type==='image')figures.push(String(node.attrs?.caption||node.attrs?.alt||'Figure without a caption'));if(node.type==='table')tables.push(documentText(node.content?.[0]||{}).trim()||'Table without a heading');node.content?.forEach(visit);}visit(doc);
 if(!figures.length&&!tables.length)return null;
 return <section className="research-card research-object-list"><h2>Figures and tables</h2><p>This list updates from your manuscript. Add or edit captions in the body.</p>{figures.length>0&&<><h3>Figures</h3><ol>{figures.map((caption,i)=><li key={i}>Figure {i+1}: {caption}</li>)}</ol></>}{tables.length>0&&<><h3>Tables</h3><ol>{tables.map((heading,i)=><li key={i}>Table {i+1}: {heading}</li>)}</ol></>}</section>;
}
