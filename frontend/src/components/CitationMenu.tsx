"use client";
import { useId, useRef, useState } from "react";
import {publicationCitations} from "@/lib/citations";
import type {PublicationRecord} from "@psf/contracts";
import { Quote } from "lucide-react";

export function CitationMenu({ title, author, date, url,authors,publication="PSF Research",kind="research",record,retracted,disabled=false }: { title: string; author: string; date: string; url: string;authors?:string[];publication?:string;kind?:"research"|"report";record?:PublicationRecord;retracted?:boolean;disabled?:boolean }) {
  const id = useId(), text = useRef<HTMLTextAreaElement>(null);
  const [format, setFormat] = useState("APA"), [notice, setNotice] = useState("");
  const citations:Record<string,string>=publicationCitations({title,authors:authors?.length?authors:[author],date,url,publication,kind,doi:record?.doi,issn:record?.issn,volume:record?.volume,issue:record?.issue,pages:record?.pages,publisher:record?.publisher,retracted,reportNumber:record?.reportNumber});
  const citation = citations[format];
  const trigger=<button type="button" className="share-btn" disabled={disabled} title={disabled?"Citations become available after publication":undefined} popoverTarget={disabled?undefined:id}><Quote size={16} strokeWidth={1.5}/>{kind==='report'?'Cite this report':'Cite this paper'}</button>;
  if(disabled)return trigger;
  return <>{trigger}
    <div id={id} popover="auto" className="share-popover citation-popover" aria-labelledby={id+"-title"}><div className="share-popover-body"><h2 id={id+"-title"}>{kind==='report'?'Cite this report':'Cite this paper'}</h2>
      <label>Citation format<select value={format} onChange={(e)=>{setFormat(e.target.value);setNotice("");}}>{Object.keys(citations).map((f)=><option key={f}>{f}</option>)}</select></label>
      <textarea ref={text} readOnly value={citation} aria-label="Citation text" rows={7}/></div>
      <div className="share-popover-footer"><div className="btn-row"><button className="btn btn-primary" type="button" onClick={async()=>{try{await navigator.clipboard.writeText(citation);setNotice("Citation copied.");}catch{text.current?.focus();text.current?.select();setNotice("Select and copy the citation above.");}}}>Copy citation</button>
      {(format === "BibTeX" || format === "RIS") && <button className="btn btn-outline" type="button" onClick={()=>{const u=URL.createObjectURL(new Blob([citation],{type:"text/plain;charset=utf-8"}));const a=document.createElement("a");a.href=u;a.download="psf-citation."+(format==="RIS"?"ris":"bib");a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}}>Download</button>}</div>
      <p role="status" className="share-notice">{notice}</p><button className="btn btn-outline share-close" type="button" popoverTarget={id} popoverTargetAction="hide">Close citation</button></div>
    </div></>;
}
