import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {Download} from 'lucide-react';
import {api,ApiRequestError} from '@/lib/api';
import {siteUrl} from '@/lib/site';
import {publicationBrand} from '@/lib/page-content';
import {graph,breadcrumbSchema} from '@/lib/schema';
import {Breadcrumbs} from '@/components/PageParts';
import {JsonLd} from '@/components/JsonLd';
import {ShareMenu} from '@/components/ShareMenu';
import {CopyLink} from '@/components/CopyLink';
import {FactCheckCardView,SourceLine,StampedImage,VerdictPill,factDate,factHref} from '@/components/factcheck/FactCheckViews';
export const revalidate=30;
type Props={params:Promise<{slug:string}>};
async function load(slug:string){try{return await api.factCheck(slug);}catch(error){if(error instanceof ApiRequestError&&error.status===404)notFound();throw error;}}
const paragraphs=(text:string)=>text.split(/\n{2,}/).map(p=>p.trim()).filter(Boolean);

export async function generateMetadata({params}:Props):Promise<Metadata>{
 const item=await load((await params).slug),brand=await publicationBrand();
 const title=item.seoTitle||item.title,description=item.seoDescription||item.summary||item.truthText.slice(0,160);
 const image={url:siteUrl(factHref(item.slug)+'/share.png'),width:1080,height:1350,type:'image/png',alt:'Myth and truth: '+item.title};
 return {title,description,alternates:{canonical:factHref(item.slug)},
  openGraph:{type:'article',url:siteUrl(factHref(item.slug)),siteName:brand.name,title,description,images:[image],publishedTime:item.publishedAt,modifiedTime:item.updatedAt},
  twitter:{card:'summary_large_image',title,description,images:[image]}};
}

export default async function FactCheckDetail({params}:Props){
 const item=await load((await params).slug),url=siteUrl(factHref(item.slug));
 const crumbs=[{name:'Home',href:'/'},{name:'Fact check',href:'/fact-check'},{name:item.title,href:factHref(item.slug)}];
 const facts=[item.firstSeen&&['First seen',factDate(item.firstSeen+'T12:00:00+05:00')],item.spreadOn&&['Where it spread',item.spreadOn],item.topic&&['Topic',item.topic.name]].filter(Boolean) as string[][];
 return <>
  <JsonLd data={graph(breadcrumbSchema(crumbs),{'@type':'ClaimReview',url,claimReviewed:item.title,datePublished:item.publishedAt,author:{'@type':'Organization',name:'Pakistan Strategic Forum'},reviewRating:{'@type':'Rating',alternateName:item.verdict}})}/>
  <div className="container-site pt-6 pb-16">
   <Breadcrumbs items={crumbs}/>
   <header className="fc-article mt-6" style={{gap:16}}>
    <div className="flex flex-wrap items-center gap-3 text-sm text-ink-500"><VerdictPill verdict={item.verdict}/><time dateTime={item.publishedAt}>{factDate(item.publishedAt)}</time><span>By {item.byline}</span></div>
    <h1 className="font-serif font-semibold text-[32px] sm:text-[44px] leading-[1.12] tracking-[-0.015em] text-balance break-words m-0">{item.title}</h1>
    {item.summary&&<p className="m-0 text-[18px] leading-relaxed text-ink-600">{item.summary}</p>}
    <div className="fc-tools"><ShareMenu url={url} title={item.title}/><CopyLink url={url}/><a className="btn btn-outline" href={factHref(item.slug)+'/share.png'} download={'psf-fact-check-'+item.slug+'.png'}><Download className="size-4" aria-hidden/>Share image</a></div>
   </header>
   <article className="fc-article mt-10">
    <section className="fc-block fc-block-myth" aria-labelledby="fc-myth"><h2 id="fc-myth">The myth</h2>
     {item.mythImage&&<StampedImage image={item.mythImage} kind="myth" stamp={item.mythStamp} priority/>}
     <div className="fc-text">{paragraphs(item.mythText).map((p,i)=><p key={i}>{p}</p>)}</div>
     <SourceLine source={item.mythSource}/>
    </section>
    <section className="fc-block fc-block-truth" aria-labelledby="fc-truth"><h2 id="fc-truth">The truth</h2>
     {item.truthImage&&<StampedImage image={item.truthImage} kind="truth" stamp={item.truthStamp}/>}
     <div className="fc-text">{paragraphs(item.truthText).map((p,i)=><p key={i}>{p}</p>)}</div>
     <SourceLine source={item.truthSource}/>
    </section>
    {facts.length>0&&<dl className="fc-facts">{facts.map(([k,val])=><div key={k}><dt>{k}</dt><dd>{val}</dd></div>)}</dl>}
    {item.relatedPath&&<p className="m-0"><Link className="font-semibold" href={item.relatedPath}>Read the related PSF coverage →</Link></p>}
   </article>
   {item.more.length>0&&<section className="mt-16" aria-labelledby="fc-more"><h2 id="fc-more" className="font-serif text-[28px] font-semibold mb-5">More fact checks</h2><div className="fc-grid">{item.more.map(m=><FactCheckCardView key={m.slug} item={m}/>)}</div></section>}
  </div>
 </>;
}
