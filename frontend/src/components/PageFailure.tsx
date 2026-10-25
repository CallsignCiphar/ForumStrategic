import type {ReactNode} from 'react';
import {publicationBrand} from '@/lib/page-content';
import Link from 'next/link';
import {StaticImage as Image} from './StaticImage';
import type {PageSnapshot} from '@psf/site-content';
import {pageValues} from '@/lib/page-values';
export async function PageFailure({page,search=false,retry,showBrand=true}:{page:PageSnapshot;search?:boolean;retry?:ReactNode;showBrand?:boolean}){
 const brand=showBrand?await publicationBrand():null,v=pageValues(page),primary=v.link('primary'),secondary=v.link('secondary');
 return <section className="container public-state">
  {brand&&<Link className="public-state-brand" href="/" aria-label={brand.name+' home'}><Image src={brand.logo} alt="" width={64} height={64}/><span>{brand.name}</span></Link>}
  <p className="eyebrow">{v.text('eyebrow')}</p><h1>{v.text('title')}</h1><p>{v.text('description')}</p>
  {search&&<form className="public-state-search" action="/search" method="get" role="search"><label htmlFor="not-found-search">Search PSF</label><div><input id="not-found-search" name="q" type="search" maxLength={120} required/><button className="btn btn-primary">Search</button></div></form>}
  <nav className="btn-row" aria-label="Explore PSF">{retry}<Link className="btn btn-outline" href={primary.href}>{primary.label}</Link><Link className="btn btn-outline" href={secondary.href}>{secondary.label}</Link><Link className="btn btn-outline" href="/newsroom">Newsroom</Link></nav>
 </section>;
}
