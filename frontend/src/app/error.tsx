"use client";
import Link from 'next/link';
import {PublicationError} from '@/components/PublicationError';
import {site} from '@/lib/site';
/** Static frame remains usable when the publication layout cannot reach its content service. */
export default function ErrorPage({error,retry}:{error:Error&{digest?:string};retry:()=>void}){
 const year=new Intl.DateTimeFormat('en-GB',{year:'numeric',timeZone:'Asia/Karachi'}).format(new Date());
 return <div className="flex min-h-dvh flex-col bg-canvas text-ink-900"><a className="skip-link" href="#main">Skip to main content</a><header className="border-b border-line bg-white"><div className="container-site flex min-h-24 flex-wrap items-center justify-between gap-4 py-4"><Link href="/" aria-label={site.name+', home'} className="inline-flex min-h-11 max-w-full items-center gap-3"><img src="/brand/psf-emblem-64.png" alt="" width={48} height={48} className="size-12 shrink-0"/><span className="max-w-56 font-serif text-lg font-semibold leading-tight text-brand-800 sm:max-w-none">{site.name}</span></Link><Link href="/" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-800 underline underline-offset-4">Back to the website</Link></div></header><main id="main" tabIndex={-1} className="min-w-0 flex-1"><PublicationError retry={retry} digest={error?.digest}/></main><footer className="container-site py-8 text-center text-sm leading-relaxed text-ink-500">© 2019–{year} {site.name}. All rights reserved.</footer></div>;
}
