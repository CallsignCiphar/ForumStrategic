import {PublicationSources} from "./PublicationSources";
import type { PublicationRecord } from "@psf/contracts";

export function PublicationIntro({record}:{record:PublicationRecord}) {
  const Findings=record.kind!=="research"?"ol":"ul";
  return <>
    {record.kind!=="article"&&<section className="publication-detail"><h2>Authors</h2><ul className="publication-authors" role="list">{record.authors.map((a,i)=><li key={i}><strong>{a.name}</strong>{a.institution&&<span>{a.institution}</span>}{a.orcid&&<a href={"https://orcid.org/"+a.orcid} target="_blank" rel="noopener noreferrer">ORCID {a.orcid}</a>}{a.corresponding&&<small>Corresponding author</small>}</li>)}</ul></section>}
    {record.takeaways.length>0&&<section className="publication-takeaways"><h2>{record.kind==="report"?"Key findings":"Key takeaways"}</h2><Findings>{record.takeaways.map((text,i)=><li key={i}>{text}</li>)}</Findings></section>}
  </>;
}
export function PublicationEnd({record,cited=[]}:{record:PublicationRecord;cited?:string[]}) {
  const statements=[["Funding",record.funding],["Conflicts of interest",record.conflicts],["Ethics",record.ethics],["Data availability",record.dataAvailability]].filter(([,value])=>value);
  const identifiers=[["Publisher",record.publisher],["ISSN",record.issn],["Volume",record.volume],["Issue",record.issue],["Pages",record.pages]].filter(([,value])=>value);
  const supplements=record.files.filter(f=>f.purpose==="research_supplement"&&f.url);
  return <>
    <PublicationSources references={record.references} style={record.referenceStyle} cited={cited}/>
    {supplements.length>0&&<section className="publication-detail"><h2>Supplementary materials</h2><ul className="publication-downloads" role="list">{supplements.map(file=><li key={file.id}><a className="btn btn-outline" href={file.url}>{file.label}</a><span>{(file.bytes/1024/1024).toFixed(1)} MB</span></li>)}</ul></section>}
    {statements.length>0&&<section className="publication-detail"><h2>Research statements</h2><dl>{statements.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>}
    {(identifiers.length>0||record.doi)&&<section className="publication-detail"><h2>Publication details</h2><dl>{identifiers.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}{record.doi&&<div><dt>DOI</dt><dd><a href={"https://doi.org/"+record.doi}>{record.doi}</a></dd></div>}</dl></section>}
    {record.licence&&<section className="publication-detail"><h2>Licence</h2><p><a href={record.licence.url} rel="license">{record.licence.label}</a></p></section>}
  </>;
}
