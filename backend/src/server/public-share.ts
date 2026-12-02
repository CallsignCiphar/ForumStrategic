import {createHash} from 'node:crypto';
import {and,eq} from 'drizzle-orm';
import type {PublicShareCard,ShareCardKind} from '@psf/contracts';
import {db,schema} from '@/db/client';
import {currentPublicArticles} from './public-visibility';
import {publicAuthor} from './public-profiles';
import {newsroomVisible,newsroomPublic,newsroomAvailability} from './newsroom';
import {approvedShareImage} from './share-images';
import {HttpError,notFound} from './http';
import {toDetail} from '@/lib/content';
import {plainSummary,publicationDescription} from '../../../shared/publication-seo';
const date=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Karachi'});
const time=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Karachi'});
type Card=Omit<PublicShareCard,'revision'>;
function versioned(card:Card,version=''):PublicShareCard{return {...card,revision:createHash('sha256').update(JSON.stringify([card,version])).digest('hex').slice(0,24)};}
export async function publicShareCard(kind:ShareCardKind,slug:string):Promise<PublicShareCard>{
 if(kind==='gallery'){
  const {galleryPage}=await import('./gallery-public'),{photo:p}=await galleryPage(slug);
  return versioned({kind,slug:p.slug,title:p.metaTitle||p.title,description:plainSummary(p.metaDescription||p.caption).slice(0,160),kicker:'GALLERY · '+p.category.name.toUpperCase(),meta:p.photographer.name,image:{url:p.images.thumb1200||p.images.display,width:Math.min(1200,p.originalWidth),height:Math.round(Math.min(1200,p.originalWidth)*p.originalHeight/p.originalWidth),alt:p.alt},override:null,canonicalPath:'/gallery/'+p.slug,authors:[p.photographer.name],publishedAt:p.publishedAt,section:p.category.name});
 }
 if(kind==='photographer'){
  const {galleryPhotographer}=await import('./gallery-public'),p=await galleryPhotographer(slug);
  return versioned({kind,slug:p.slug,title:p.name,description:plainSummary(p.bio||'Original photographs by '+p.name+' for Pakistan Strategic Forum.').slice(0,160),kicker:'PSF PHOTOGRAPHER',meta:p.counts.photos+' published photographs',image:p.photo?{url:p.photo,width:400,height:400,alt:p.name}:null,override:null,canonicalPath:'/photographers/'+p.slug,authors:[p.name]});
 }
 if(kind==='author'){
  const p=await publicAuthor(slug,new URLSearchParams());
  return versioned({kind,slug:p.slug,title:p.name,description:plainSummary(p.bio||`Reporting and analysis by ${p.name} for Pakistan Strategic Forum.`).slice(0,160),kicker:'PSF CONTRIBUTORS',meta:[p.title,p.affiliation].filter(Boolean).join(' · '),image:p.photo?{...p.photo,width:400,height:400}:null,override:null,canonicalPath:'/authors/'+p.slug,authors:[p.name]});
 }
 if(kind==='newsroom'){
  const now=new Date(),[row]=await db.select().from(schema.newsroomPosts).where(and(eq(schema.newsroomPosts.slug,slug),newsroomVisible(now)));
  if(!row){if(await newsroomAvailability(slug,now)==='gone')throw new HttpError(410,'gone','This publication is no longer available.');throw notFound();}
  const n=(await newsroomPublic([row],now))[0],share=await approvedShareImage('newsroom',row.id);
  return versioned({kind,slug,title:n.headline,description:plainSummary(n.summary).slice(0,160),kicker:['NEWSROOM',n.locationDetails?.region].filter(Boolean).join(' · '),meta:time.format(new Date(n.publishedAt))+' PKT',image:n.image,override:share.image,canonicalPath:'/newsroom/'+slug,publishedAt:n.publishedAt,modifiedAt:n.updatedAt,section:n.topic?.name,authors:['PSF Newsroom']},share.revision);
 }
 const current=(await currentPublicArticles()).find(a=>a.slug===slug);
 if(!current){const [p]=await db.select({publishedAt:schema.posts.publishedAt,status:schema.posts.status}).from(schema.posts).where(eq(schema.posts.slug,slug));if(p?.publishedAt&&p.publishedAt<=new Date()&&p.status!=='published')throw new HttpError(410,'gone','This publication is no longer available.');throw notFound();}
 const a=toDetail(current),actual=a.publicationKind||(a.format==='Report'?'report':'article');if(actual!==kind)throw notFound();
 const [row]=await db.select({id:schema.posts.id}).from(schema.posts).where(eq(schema.posts.slug,slug));
 const share=row?await approvedShareImage('publication',row.id,a.publication):{image:null,revision:''},authors=a.publication?.authors.map(a=>a.name)||[a.author.name],title=(current.retraction?'[Retracted] ':'')+(a.seo?.title||a.title);
 const section=[a.topic.name,a.topic.subtopic?.name].filter(Boolean).join(' / '),report=kind==='report';
 const archived = a.provenance.source === 'pakstrategic-archive';
 const meta = archived ? authors.join(', ') : authors.join(', ')+' · '+date.format(new Date(a.publishedAt));
 const dates = archived ? {} : { publishedAt: a.publishedAt, modifiedAt: a.modifiedAt };
 return versioned({kind,slug,title,description:publicationDescription(a),kicker:report?'REPORT · PDF'+(a.publication?.reportNumber?' · '+a.publication.reportNumber:''):kind==='research'?'PSF RESEARCH':a.format.toUpperCase()+' · '+section.toUpperCase(),meta,image:a.image||null,override:current.retraction?null:share.image,canonicalPath:'/'+(report?'reports':kind==='research'?'research':'articles')+'/'+slug,...dates,section,authors,...kind==='research'?{badge:current.retraction?'RETRACTED':(a.publication?.reviewerCount||0)>0?'PEER-REVIEWED':undefined}:{}},share.revision);
}
