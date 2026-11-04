import type {ReactNode} from 'react';
import {publicationBrand} from '@/lib/page-content';
import Link from 'next/link';
import {StaticImage as Image} from './StaticImage';
import type {PageSnapshot} from '@psf/site-content';
import {pageValues} from '@/lib/page-values';
export async function PageFailure({page,search=false,retry,showBrand=true}:{page:PageSnapshot;search?:boolean;retry?:ReactNode;showBrand?:boolean}){
 const code=page.key==='not-found'?'404':page.key==='gone'?'410':'500';
 const brand=showBrand?await publicationBrand():null,v=pageValues(page),primary=v.link('primary'),secondary=v.link('secondary');
 return <section className="public-state">
  {brand&&<Link className="public-state-brand" href="/" aria-label={brand.name+' home'}><Image src={brand.logo} alt="" width={64} height={64}/><span>{brand.name}</span></Link>}
  <span className="public-state-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="12" cy="12" r="9"/><path d="M12 8v5m0 3h.01"/></svg></span><p className="public-state-code" aria-hidden="true">{code}</p>{v.text('eyebrow')!==code&&<p className="eyebrow">{v.text('eyebrow')}</p>}<h1>{v.text('title')}</h1><p>{v.text('description')}</p>
  {search&&<form className="public-state-search" action="/search" method="get" role="search"><label htmlFor="not-found-search">Search PSF</label><div><input id="not-found-search" name="q" type="search" maxLength={120} required/><button className="btn btn-primary">Search</button></div></form>}
  <nav className="btn-row" aria-label="Explore PSF">{retry}<Link className="btn btn-outline" href={primary.href}>{primary.label}</Link><Link className="btn btn-outline" href={secondary.href}>{secondary.label}</Link><Link className="btn btn-outline" href="/newsroom">Newsroom</Link></nav>
 </section>;
}
