import {isCurrentAuthoring} from "../../../shared/authoring-rules";
import {formatDate} from "@/lib/format";
import {PublicationSources} from "./PublicationSources";
import type { PublicationRecord } from "@psf/contracts";

export function PublicationIntro({record}:{record:PublicationRecord}) {
  const Findings="ol";
  return <>
    {record.kind!=="article"&&<section id="publication-authors" tabIndex={-1} className="publication-detail"><h2>Authors</h2><ul className="publication-authors" role="list">{record.authors.map((a,i)=><li key={i}><strong>{a.name}</strong>{a.institution&&<span>{a.institution}</span>}{a.orcid&&<a href={"https://orcid.org/"+a.orcid} target="_blank" rel="noopener noreferrer">ORCID {a.orcid}</a>}{a.corresponding&&<small>Corresponding author</small>}</li>)}</ul></section>}
    {record.kind==="report"&&[record.eventDate,record.eventCity,record.venue,record.partners].some(Boolean)&&<section id="publication-event" tabIndex={-1} className="publication-detail"><h2>Event details</h2><dl>{[["Date",record.eventDate?formatDate(record.eventDate):null],["City",record.eventCity],["Venue",record.venue],["Partner organisations",record.partners]].filter(([,value])=>value).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>}
    {record.takeaways.length>0&&<section id="publication-takeaways" tabIndex={-1} className="publication-takeaways"><h2>{record.kind==="report"&&!isCurrentAuthoring(record)?"Key findings":"Key takeaways"}</h2><Findings>{record.takeaways.map((text,i)=><li key={i}>{text}</li>)}</Findings></section>}
  </>;
}
export function PublicationEnd({record,cited=[]}:{record:PublicationRecord;cited?:string[]}) {
  const statements=[["Funding",record.funding],["Conflicts of interest",record.conflicts],["Ethics",record.ethics],["Data availability",record.dataAvailability]].filter(([,value])=>value);
  const identifiers=[["Publisher",record.publisher],["ISSN",record.issn],["Volume",record.volume],["Issue",record.issue],["Pages",record.pages]].filter(([,value])=>value);
  const supplements=record.files.filter(f=>f.purpose==="research_supplement"&&f.url);
  return <>
    <PublicationSources references={record.references} style={record.referenceStyle} cited={cited}/>
    {supplements.length>0&&<section id="publication-supplements" tabIndex={-1} className="publication-detail"><h2>Supplementary materials</h2><ul className="publication-downloads" role="list">{supplements.map(file=><li key={file.id}><a className="btn btn-outline" href={file.url}>{file.label}</a><span>{(file.bytes/1024/1024).toFixed(1)} MB</span></li>)}</ul></section>}
    {statements.length>0&&<section id="publication-statements" tabIndex={-1} className="publication-detail"><h2>Research statements</h2><dl>{statements.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>}
    {(identifiers.length>0||record.doi)&&<section id="publication-identifiers" tabIndex={-1} className="publication-detail"><h2>Publication details</h2><dl>{identifiers.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}{record.doi&&<div><dt>DOI</dt><dd><a href={"https://doi.org/"+record.doi}>{record.doi}</a></dd></div>}</dl></section>}
    {record.kind==='research'&&record.reviewerCount>0&&<section id="publication-peer-review" tabIndex={-1} className="publication-detail"><h2>Peer review statement</h2><p>{record.reviewModel==='academic_psf'?<>This publication was reviewed by an academic reviewer and a PSF reviewer before editorial approval. Reviewer identities remain confidential to authors.</>:<>This publication completed double-blind review by {record.reviewerCount} {record.reviewerCount===1?'reviewer':'reviewers'} before editorial approval.</>}</p></section>}
    {record.licence&&<section id="publication-licence" tabIndex={-1} className="publication-detail"><h2>Licence</h2><p><a href={record.licence.url} rel="license">{record.licence.label}</a></p></section>}
  </>;
}
