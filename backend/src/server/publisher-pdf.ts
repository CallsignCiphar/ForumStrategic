import {requireResearchEnabled} from "./research-module";
import fs from "node:fs/promises";
import path from "node:path";
import {createHash,randomUUID} from "node:crypto";
import {PDFDocument,PDFName,rgb,degrees,type PDFFont,type PDFPage} from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import {eq} from "drizzle-orm";
import {db,schema} from "@/db/client";
import type {PublicationRecord,RetractionNotice} from "@psf/contracts";
import {bad,conflict,HttpError,notFound} from "./http";
import {MEDIA_DIR} from "./media";
import {publicAuthorView} from "./publication-authors";
import {snapshotOf,type Post} from "./publication-snapshots";
const FORMAT_VERSION=8;
const directory=path.join(process.cwd(),'assets/pdf');
const inFlight=new Map<string,Promise<{bytes:Buffer;pageCount:number;hash:string}>>();
type Input={source:{id:string;storageKey:string;sha256:string};title:string;record:PublicationRecord;date:string;canonical:string;proof?:boolean;retraction?:RetractionNotice};
const clean=(s:string)=>s.replace(/[\u0000-\u001f]/g,' ').replace(/\s+/g,' ').trim();
const dateLabel=(date:string)=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Karachi'}).format(new Date(date));
/** Cover plus the scanned anonymous manuscript. No source metadata, title page or review files enter it. */
export async function publisherPdf(input:Input){
 const {source,title,record,date,canonical,proof=false,retraction}=input;
 const publicRecord={type:record.type,abstract:record.abstract,authors:record.authors,receivedAt:record.receivedAt,acceptedAt:record.acceptedAt,doi:record.doi,issn:record.issn,volume:record.volume,issue:record.issue,pages:record.pages,licence:record.licence,publisher:record.publisher};
 const hash=createHash('sha256').update(JSON.stringify({format:FORMAT_VERSION,source:source.sha256,title,record:publicRecord,date:dateLabel(date),canonical,proof,retraction})).digest('hex');
 const cache=path.join(MEDIA_DIR,'documents',source.id,'publisher-'+hash+'.pdf');
 try{const bytes=await fs.readFile(cache);const pdf=await PDFDocument.load(bytes,{updateMetadata:false});return {bytes,pageCount:pdf.getPageCount(),hash};}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw new HttpError(503,'pdf_unavailable','The publication PDF is temporarily unavailable. Please try again.');}
 if(inFlight.has(hash))return inFlight.get(hash)!;
 if(inFlight.size>=2)throw new HttpError(503,'pdf_busy','Publication PDFs are being prepared. Please try again shortly.');
 const work=(async()=>{
 const original=await fs.readFile(path.join(MEDIA_DIR,source.storageKey)).catch(()=>null);if(!original)throw notFound('The approved manuscript file is unavailable.');
 const sourcePdf=await PDFDocument.load(original,{updateMetadata:false,throwOnInvalidObject:true});
 if(!sourcePdf.getPageCount()||sourcePdf.getPageCount()>1500)throw bad('The approved manuscript has an invalid page count.');
 const pdf=await PDFDocument.create({updateMetadata:false});pdf.registerFontkit(fontkit);
 const [sans,regular,serif,emblem]=await Promise.all([pdf.embedFont(await fs.readFile(path.join(directory,'Inter-SemiBold.ttf')),{subset:false}),pdf.embedFont(await fs.readFile(path.join(directory,'Inter-Regular.ttf')),{subset:false}),pdf.embedFont(await fs.readFile(path.join(directory,'SourceSerif4-Semibold.ttf')),{subset:true}),pdf.embedPng(await fs.readFile(path.join(directory,'psf-emblem-300.png')))]);
 const ink=rgb(20/255,23/255,26/255),green=rgb(4/255,65/255,31/255),muted=rgb(90/255,97/255,105/255),line=rgb(228/255,226/255,220/255);
 let page:PDFPage,y=0;const covers:PDFPage[]=[];
 const newCover=()=>{page=pdf.addPage([595.28,841.89]);covers.push(page);page.drawImage(emblem,{x:48,y:752,width:43,height:43});page.drawText('PAKISTAN STRATEGIC FORUM',{x:105,y:779,font:sans,size:10,color:green});page.drawText('PSF RESEARCH',{x:105,y:759,font:sans,size:9,color:muted});page.drawLine({start:{x:48,y:733},end:{x:547,y:733},thickness:1,color:line});y=708;};
 const lines=(value:string,font:PDFFont,size:number)=>{const available=499,words=clean(value).split(' '),out:string[]=[];let current='';const supported=new Set(font.getCharacterSet());if([...value].some(c=>!/[\s]/.test(c)&&!supported.has(c.codePointAt(0)!)))throw bad('The publication title or author details contain characters the PDF typeface cannot render. Contact the editorial team before publication.','publication');for(const word of words){const candidate=current?current+' '+word:word;if(font.widthOfTextAtSize(candidate,size)<=available){current=candidate;continue;}if(current)out.push(current);current='';for(const c of word){if(font.widthOfTextAtSize(current+c,size)>available){out.push(current);current='';}current+=c;}}if(current)out.push(current);return out;};
 const text=(value:string,font=sans,size=10,color=ink,gap=8)=>{for(const text of lines(value,font,size)){if(y<88)newCover();page.drawText(text,{x:48,y,font,size,color});y-=size*1.5;}y-=gap;};
 const heading=(label:string)=>{if(y<125)newCover();y-=8;text(label,sans,9,green,5);};
 newCover();if(proof)text('PUBLICATION PROOF - NOT PUBLISHED',sans,9,muted,12);
 if(retraction){text('RETRACTED — '+dateLabel(retraction.at),sans,12,rgb(.6,.08,.08),10);text(retraction.text,regular,10,ink,16);}
 text(record.type.toUpperCase(),sans,9,green,10);text(title,serif,24,ink,18);
 for(const author of record.authors){const height=lines(author.name+(author.corresponding?' · Corresponding author':''),sans,11).length*16.5+10+(author.institution?lines(author.institution,sans,9).length*13.5+2:0)+(author.orcid?15.5:0);if(y-height<88&&height<620)newCover();text(author.name+(author.corresponding?' · Corresponding author':''),sans,11,ink,2);if(author.institution)text(author.institution,sans,9,muted,2);if(author.orcid)text('ORCID '+author.orcid,sans,9,muted,2);y-=8;}
 heading('PUBLICATION RECORD');
 text([record.receivedAt?'Received '+dateLabel(record.receivedAt):'',record.acceptedAt?'Accepted '+dateLabel(record.acceptedAt):'',(proof?'Publication date preview: ':'Published ')+dateLabel(date)].filter(Boolean).join('  |  '),sans,9,muted,6);
 if(record.doi)text('DOI: '+record.doi,sans,10,green,4);
 const journal=[record.issn?'ISSN '+record.issn:'',record.volume?'Volume '+record.volume:'',record.issue?'Issue '+record.issue:'',record.pages?'Pages '+record.pages:''].filter(Boolean).join(' · ');if(journal)text(journal,sans,9,muted,6);
 heading('ABSTRACT');text(record.abstract,regular,10,ink,10);
 heading('CITE THIS PAPER');text(record.authors.map(a=>a.name).join(', ')+'. ('+new Intl.DateTimeFormat('en',{year:'numeric',timeZone:'Asia/Karachi'}).format(new Date(date))+'). '+title+'. PSF Research. '+(record.doi?'https://doi.org/'+record.doi:canonical),regular,9,muted,6);
 if(record.licence){heading('LICENCE');text(record.licence.label,sans,9,muted,2);text(record.licence.url,sans,9,green,6);}
 text('Published by '+(record.publisher||'Pakistan Strategic Forum'),sans,9,muted,0);
 covers.forEach((p,i)=>{p.drawLine({start:{x:48,y:63},end:{x:547,y:63},thickness:1,color:line});p.drawText('PSF Research  ·  Publication record '+(i+1)+' / '+covers.length,{x:48,y:44,font:sans,size:8,color:muted});});
 for(const p of await pdf.copyPages(sourcePdf,sourcePdf.getPageIndices()))pdf.addPage(p);
 if(retraction)for(const p of pdf.getPages()){const {width,height}=p.getSize(),size=Math.max(12,Math.min(60,width/10));p.drawText('RETRACTED',{x:width*.12,y:height*.4,size,font:sans,color:rgb(.65,.1,.1),opacity:.22,rotate:degrees(35)});p.setSize(width,height+24);p.drawText('RETRACTED · '+dateLabel(retraction.at),{x:Math.min(24,width*.04),y:height+8,size:Math.min(9,width/40),font:sans,color:rgb(.6,.08,.08)});}
 pdf.setTitle((retraction?'[Retracted] ':'')+title);pdf.setAuthor(record.authors.map(a=>a.name).join(', '));pdf.setSubject('PSF Research publication');pdf.setCreator('Pakistan Strategic Forum');pdf.setProducer('Pakistan Strategic Forum');pdf.setLanguage('en');pdf.setCreationDate(new Date(date));pdf.setModificationDate(new Date(date));pdf.catalog.delete(PDFName.of('Metadata'));
 const bytes=Buffer.from(await pdf.save()),temp=cache+'.'+randomUUID()+'.tmp';await fs.mkdir(path.dirname(cache),{recursive:true});try{await fs.writeFile(temp,bytes,{mode:0o600,flag:'wx'});await fs.rename(temp,cache);}finally{await fs.unlink(temp).catch(()=>{});}
 return {bytes,pageCount:pdf.getPageCount(),hash};
 })();inFlight.set(hash,work);try{return await work;}finally{inFlight.delete(hash);}
}
export async function publicationPdfRecord(tx:Pick<typeof db,'select'>,record:PublicationRecord,title:string,date:Date,canonical:string,proof=false,retraction?:RetractionNotice){
 const entry=record.files.find(f=>['research_manuscript','research_publisher_pdf'].includes(f.purpose));if(!entry)throw conflict('The approved research manuscript is missing.');
 const [source]=await tx.select().from(schema.privateFiles).where(eq(schema.privateFiles.id,entry.id));if(!source||source.status!=='ready'||source.purpose!=='research_manuscript'||source.deletedAt||!source.storageKey)throw conflict('The approved research manuscript is not ready.');
 const result=await publisherPdf({source:{...source,storageKey:source.storageKey},record,title,date:date.toISOString(),canonical,proof,retraction});
 return {...result,record:{...record,files:record.files.map(f=>f.id===entry.id?{...f,purpose:'research_publisher_pdf',label:'PSF research publication PDF',bytes:result.bytes.length,pageCount:result.pageCount}:f)}};
}
export async function publicResearchPdf(post:Post){
 await requireResearchEnabled();
 if(!post.active||post.deletedAt||post.purgedAt||post.status!=='published'||!post.publishedAt||post.publishedAt>new Date())throw notFound();
 const authors=await db.select().from(schema.postAuthors).where(eq(schema.postAuthors.postId,post.id));if(authors.length&&authors.every(a=>a.removedAt))throw notFound();
 const view=publicAuthorView(post.live||snapshotOf(post),authors);if(view.publication?.kind!=='research'||!view.title)throw notFound();
 return publicationPdfRecord(db,view.publication,view.title,post.publishedAt,(process.env.SITE_URL||'https://www.forumstrategic.com').replace(/\/$/,'')+'/research/'+post.slug,false,post.retraction||undefined);
}
export function pdfResponse(bytes:Buffer,proof=false){return new Response(new Uint8Array(bytes),{headers:{'Content-Type':'application/pdf','Content-Length':String(bytes.length),'Content-Disposition':`${proof?'inline':'attachment'}; filename="psf-research${proof?'-proof':''}.pdf"`,'Cache-Control':proof?'private, no-store':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"sandbox; default-src 'none'",'X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer'}});}

/** Disposable derived editions are regenerated from retained approved records after 30 days. */
export async function purgePublisherPdfCache(now=new Date()){
 const root=path.join(MEDIA_DIR,'documents');let removed=0;
 const folders=await fs.readdir(root,{withFileTypes:true}).catch(()=>[]);
 for(const folder of folders){if(!folder.isDirectory()||!/^[a-f0-9-]{36}$/.test(folder.name))continue;const dir=path.join(root,folder.name);const entries=await fs.readdir(dir,{withFileTypes:true}).catch(()=>[]);
 for(const entry of entries){if(!entry.isFile()||!/^publisher-[a-f0-9]{64}\.pdf(?:\.[a-f0-9-]{36}\.tmp)?$/.test(entry.name))continue;const full=path.join(dir,entry.name),stat=await fs.stat(full).catch(()=>null);if(stat&&stat.mtimeMs<now.getTime()-30*86400000){await fs.unlink(full).catch(()=>{});removed++;}}}
 return removed;
}
