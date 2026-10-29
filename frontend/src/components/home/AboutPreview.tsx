import Link from 'next/link';
import {BookOpen,Globe2,Newspaper,PenLine,ArrowRight} from 'lucide-react';
import type {HomeFeed,CoverageData} from '@psf/contracts';
import {sitePage,publicationBrand} from '@/lib/page-content';
import {pageValues,type CopySection} from '@/lib/page-values';
import {PageCopy} from '@/components/PageCopy';

export async function AboutPreview({statistics,coverage}:{statistics:HomeFeed['stats'];coverage:CoverageData|null}){
 const [page,brand]=await Promise.all([sitePage('about'),publicationBrand()]),v=pageValues(page),icons=[PenLine,BookOpen,Newspaper,Globe2];
 return <section className="container home-about" aria-labelledby="home-about-heading"><div className="home-about-panel">
  <div className="home-about-copy"><p className="eyebrow">About us</p><h2 id="home-about-heading">{v.text('lede')||v.text('title')}</h2>
   <div className="home-about-pillars">{v.rows<CopySection>('work').slice(0,4).map((p,i)=>{const Icon=icons[i];return <div key={p.title}><Icon size={20} aria-hidden/><div><h3>{p.title}</h3><PageCopy text={p.body}/></div></div>;})}</div>
   <div className="btn-row"><Link className="btn btn-primary" href="/about">About PSF<ArrowRight size={16} aria-hidden/></Link><Link className="text-link" href="/editorial-policy">Our editorial standards</Link></div>
  </div>
  <div className="home-about-facts"><div className="home-about-brand"><img src={brand.logo} width={64} height={64} alt=""/><p>{brand.name}<span>Analysis. Research. Perspective.</span></p></div>
   <dl><div><dt>Published articles</dt><dd>{statistics.articles.toLocaleString()}</dd></div>{coverage&&<div><dt>Locations covered</dt><dd>{coverage.totals.locations.toLocaleString()}</dd></div>}<div><dt>Topic desks</dt><dd>{statistics.topics.toLocaleString()}</dd></div>{statistics.earliest&&<div><dt>Publishing since</dt><dd>{new Date(statistics.earliest).getUTCFullYear()}</dd></div>}</dl>
  </div>
 </div></section>;
}
