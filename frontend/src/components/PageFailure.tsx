import type {ReactNode} from 'react';
import {publicationBrand} from '@/lib/page-content';
import Link from 'next/link';
import {StaticImage as Image} from './StaticImage';
import type {PageSnapshot} from '@psf/site-content';
import {pageValues} from '@/lib/page-values';
import {FailureCard} from './FailureCard';

export async function PageFailure({page,search=false,retry,showBrand=true}:{page:PageSnapshot;search?:boolean;retry?:ReactNode;showBrand?:boolean}){
 const code=page.key==='not-found'?'404':page.key==='gone'?'410':'500';
 const brand=showBrand?await publicationBrand():null,v=pageValues(page);
 return <>
  {brand&&<Link className="public-state-brand" href="/" aria-label={brand.name+' home'}><Image src={brand.logo} alt="" width={64} height={64}/><span>{brand.name}</span></Link>}
  <FailureCard code={code} eyebrow={v.text('eyebrow')} title={v.text('title')} description={v.text('description')} search={search} primary={v.link('primary')} secondary={v.link('secondary')} retry={retry}/>
 </>;
}
