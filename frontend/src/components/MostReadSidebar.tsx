import type {ArticleSummary} from '@psf/contracts';
import Link from 'next/link';
import {contentHref} from '@/lib/site';
import {Byline,Kicker} from './Story';

/** Rankings use measured, currently public work; private read totals are never shown. */
export function MostReadSidebar({items,title}:{items:ArticleSummary[];title:string}){
 if(!items.length)return null;
 return <aside className="browse-most-read" aria-label={title}><h2>{title}</h2><ol role="list">{items.map(item=><li key={item.slug}><Kicker article={item} compact/><h3><Link href={contentHref(item)}>{item.title}</Link></h3><Byline article={item} short readTime={false}/></li>)}</ol></aside>;
}
