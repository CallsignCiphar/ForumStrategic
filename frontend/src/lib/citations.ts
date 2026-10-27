export type CitationInput={title:string;authors:string[];date:string;url:string;publication:string;kind:'research'|'report';doi?:string;issn?:string;volume?:string;issue?:string;pages?:string;publisher?:string;retracted?:boolean;reportNumber?:string};
export function publicationCitations(v:CitationInput){
 const line=(s:string)=>s.replace(/[\r\n]+/g,' ').trim(),tex=(s:string)=>line(s).replace(/[{}\\%#&_$]/g,c=>'\\'+c);
 const names=v.authors.map(line),authors=names.join(', '),title=line(v.title)+(v.kind==='report'&&v.reportNumber?' ('+line(v.reportNumber)+')':'')+(v.retracted?" [Retracted]":""),journal=line(v.publication),year=new Intl.DateTimeFormat("en",{year:"numeric",timeZone:"Asia/Karachi"}).format(new Date(v.date)),url=v.doi?'https://doi.org/'+v.doi:v.url;
 const issue=v.volume?`, ${v.volume}${v.issue?'('+v.issue+')':''}`:v.issue?`, issue ${v.issue}`:'',pages=v.pages?', pp. '+v.pages:'';
 const optional:Record<string,string|undefined>={doi:v.doi,issn:v.issn,volume:v.volume,number:v.kind==='report'?v.reportNumber:v.issue,pages:v.pages,publisher:v.publisher};
 const bib=Object.entries(optional).filter(([,value])=>value).map(([key,value])=>'  '+key+' = {'+tex(value!)+'},');
 const ris=[['DO',v.doi],['SN',v.issn],['VL',v.volume],['IS',v.kind==='report'?v.reportNumber:v.issue],['SP',v.pages?.split('-')[0]],['EP',v.pages?.includes('-')?v.pages.split('-')[1]:undefined],['PB',v.publisher]].filter(([,value])=>value).map(([key,value])=>key+'  - '+line(value!));
 return {
 APA:`${authors}. (${year}). ${title}. ${journal}${issue}${v.pages?', '+v.pages:''}. ${url}`,
 Chicago:`${authors}. "${title}." ${journal}${issue} (${year})${v.pages?': '+v.pages:''}. ${url}.`,
 Harvard:`${authors} (${year}) ‘${title}’, ${journal}${issue}${pages}. Available at: ${url}.`,
 BibTeX:['@'+(v.kind==='report'?'techreport':'article')+'{psf'+year+',','  title = {'+tex(title)+'},','  author = {'+tex(names.join(' and '))+'},','  year = {'+year+'},','  '+(v.kind==='report'?'institution':'journal')+' = {'+tex(journal)+'},',...bib,'  url = {'+tex(v.url)+'}','}'].join('\n'),
 RIS:['TY  - '+(v.kind==='report'?'RPRT':'JOUR'),'TI  - '+title,...names.map(n=>'AU  - '+n),'PY  - '+year,'JO  - '+journal,...ris,'UR  - '+line(v.url),'ER  -'].join('\n'),
 };
}
