import Link from 'next/link';
import {site} from '@/lib/site';
import {statePage} from '@/lib/page-content';
import {pageValues} from '@/lib/page-values';
import './unavailable.css';
import {RetryPublication} from './RetryPublication';
export const metadata={title:'Publication unavailable',robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{state?:string}>}){const state=(await searchParams).state,temporary=state==='temporary',v=pageValues(await statePage(temporary?'server-error':state==='gone'?'gone':'not-found')),primary=v.link('primary'),secondary=v.link('secondary');return <div className="publication-message"><header><Link href="/"><img src={site.logo} width={48} height={48} alt=""/><span>Pakistan Strategic Forum</span></Link></header><main id="main"><p className="eyebrow">{v.text('eyebrow')}</p><h1>{v.text('title')}</h1><p>{v.text('description')}</p><div className="btn-row">{temporary&&<RetryPublication/>}<Link className={temporary?'btn btn-outline':'btn btn-primary'} href={primary.href}>{primary.label}</Link><Link className="btn btn-outline" href={secondary.href}>{secondary.label}</Link></div></main><footer>Pakistan Strategic Forum · Defence, geopolitics and national affairs</footer></div>;}
