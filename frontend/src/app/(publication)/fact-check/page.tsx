import Link from 'next/link';
import {ShieldCheck} from 'lucide-react';
import {FACT_VERDICTS} from '../../../../../shared/fact-check';
import {api} from '@/lib/api';
import {sitePage,pageMetadata} from '@/lib/page-content';
import {pageValues} from '@/lib/page-values';
import {CMSPageHero as PageHero} from '@/components/CMSPageHero';
import {FactCheckCardView} from '@/components/factcheck/FactCheckViews';
export const revalidate=30;
export async function generateMetadata(){return {...await pageMetadata('fact-check'),alternates:{canonical:'/fact-check'}};}
type Props={searchParams:Promise<{verdict?:string;page?:string}>};
const href=(verdict:string,page=1)=>'/fact-check'+(verdict||page>1?'?'+new URLSearchParams({...verdict?{verdict}:{},...page>1?{page:String(page)}:{}}):'');
export default async function FactCheckPage({searchParams}:Props){
 const query=await searchParams,verdict=(FACT_VERDICTS as readonly string[]).includes(query.verdict||'')?query.verdict!:'',page=Math.max(1,Number(query.page)||1);
 const [snapshot,feed]=await Promise.all([sitePage('fact-check'),api.factChecks({...verdict?{verdict}:{},page,pageSize:12}).catch(()=>null)]);
 const v=pageValues(snapshot),steps=v.rows<{title:string;body:string}>('steps'),pages=feed?Math.max(1,Math.ceil(feed.total/feed.pageSize)):1;
 const all=feed?Object.values(feed.verdicts).reduce((a,b)=>a+b,0):0;
 return <>
  <PageHero compact art={3} crumbs={[{name:'Home',href:'/'},{name:'Fact check',href:'/fact-check'}]} eyebrow={v.text('eyebrow')} title={v.text('title')} accent={v.text('accent')} lede={v.text('lede')}/>
  <section className="container-site mt-10" aria-labelledby="fc-how"><h2 id="fc-how" className="font-serif text-[28px] font-semibold mb-5">{v.text('howTitle')}</h2>
   <ol className="fc-steps">{steps.map(step=><li key={step.title}><h3>{step.title}</h3><p>{step.body}</p></li>)}</ol></section>
  <section className="container-site mt-14" aria-label="Fact checks">
   <nav aria-label="Filter by verdict"><ul className="fc-filters">
    <li><Link className="fc-chip" href={href('')} aria-current={!verdict?'page':undefined}>All<small>{all}</small></Link></li>
    {FACT_VERDICTS.map(name=><li key={name}><Link className="fc-chip" href={href(name)} aria-current={verdict===name?'page':undefined}>{name}<small>{feed?.verdicts[name]||0}</small></Link></li>)}
   </ul></nav>
   {!feed?<div className="card p-10 text-center"><p className="m-0">Fact checks could not be loaded. Please try again shortly.</p></div>
    :!feed.items.length?<div className="card p-10 text-center"><ShieldCheck className="mx-auto size-8 text-brand-700" aria-hidden/><p className="mt-3 mb-0 font-semibold">{verdict?'No fact checks with this verdict yet.':'The first fact checks are on their way.'}</p>{verdict&&<p className="mt-2"><Link href="/fact-check">See all fact checks</Link></p>}</div>
    :<div className="fc-grid">{feed.items.map(item=><FactCheckCardView key={item.slug} item={item}/>)}</div>}
   {pages>1&&<nav className="mt-10 flex items-center justify-between gap-4" aria-label="Pages"><Link className={'btn btn-outline'+(page<=1?' pointer-events-none opacity-40':'')} aria-disabled={page<=1} href={href(verdict,Math.max(1,page-1))}>Previous</Link><span className="text-sm text-ink-500">Page {page} of {pages}</span><Link className={'btn btn-outline'+(page>=pages?' pointer-events-none opacity-40':'')} aria-disabled={page>=pages} href={href(verdict,Math.min(pages,page+1))}>Next</Link></nav>}
  </section>
 </>;
}
