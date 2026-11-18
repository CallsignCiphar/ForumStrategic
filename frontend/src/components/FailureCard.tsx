import type {ReactNode,Ref} from 'react';
import Link from 'next/link';
import {Archive,ArrowLeft,Compass,Home,Search,ServerCrash,Wrench} from 'lucide-react';
import {ButtonLink,btn} from './ui';

type Action={href:string;label:string};
type Props={code:string;eyebrow?:string;title:string;description:string;search?:boolean;primary?:Action;secondary?:Action;retry?:ReactNode;children?:ReactNode;headingRef?:Ref<HTMLHeadingElement>};

/** Source recovery card shared by the route, outage and client error boundaries. */
export function FailureCard({code,eyebrow,title,description,search=false,primary,secondary,retry,children,headingRef}:Props){
 const Icon=code==='404'?Compass:code==='410'?Archive:code==='Maintenance'?Wrench:ServerCrash;
 return <section className="container-site py-14 sm:py-24">
  <div className="relative max-w-3xl mx-auto rounded-[32px] bg-white shadow-soft overflow-hidden">
   <div className="absolute -top-24 -right-24 size-72 rounded-full bg-mint-100" aria-hidden/>
   <div className="absolute -bottom-28 -left-16 size-64 rounded-full bg-brand-50" aria-hidden/>
   <div className="relative p-8 sm:p-14 text-center">
    <span className="mx-auto size-16 rounded-3xl bg-brand-800 text-white grid place-items-center shadow-lift"><Icon className="size-8" aria-hidden/></span>
    <p className={(code==='Maintenance'?'text-[30px] sm:text-[44px]':'text-[56px] sm:text-[80px]')+' mt-6 font-serif leading-none font-semibold text-brand-800 tabular-nums'} aria-hidden>{code}</p>
    {eyebrow&&eyebrow!==code&&<p className="eyebrow mt-3">{eyebrow}</p>}
    <h1 ref={headingRef} tabIndex={headingRef?-1:undefined} className="mt-4 font-serif text-[28px] sm:text-[36px] font-semibold text-balance">{title}</h1>
    <p className="mt-3 text-[17px] text-ink-600 max-w-lg mx-auto whitespace-pre-wrap [overflow-wrap:anywhere]">{description}</p>
    {children}
    {search&&<form className="public-state-search-frame mt-8 relative max-w-md mx-auto" action="/search" method="get" role="search">
     <Search className="size-5 absolute left-4 top-1/2 -translate-y-1/2 text-ink-400" aria-hidden/>
     <input name="q" type="search" maxLength={120} required aria-label="Search PSF" placeholder="Search the site" className="w-full h-14 pl-12 pr-4 rounded-2xl bg-canvas ring-1 ring-line outline-none focus:ring-2 focus:ring-brand-400"/>
     <button className={btn('primary','sm','sr-only focus:not-sr-only focus:mt-2')}>Search</button>
    </form>}
    <nav className="mt-8 flex flex-col sm:flex-row justify-center gap-3" aria-label="Explore PSF">
     {retry}{primary&&<ButtonLink href={primary.href} size="lg" className="rounded-full" variant={retry?'secondary':'primary'}>{code==='404'&&<Home className="size-4" aria-hidden/>}{primary.label}</ButtonLink>}
     {secondary&&<ButtonLink href={secondary.href} size="lg" variant="secondary" className="rounded-full"><ArrowLeft className="size-4" aria-hidden/>{secondary.label}</ButtonLink>}
    </nav>
    {code!=='Maintenance'&&<div className="mt-10 pt-8 border-t border-line">
     <p className="text-sm text-ink-500">Explore PSF</p>
     <div className="mt-3 flex flex-wrap justify-center gap-2">{[['Newsroom','/newsroom'],['Global Watch','/global-watch'],['Reports','/reports'],['Defence','/topics/defence']].map(([label,href])=><Link key={href} href={href} className="min-h-10 px-4 rounded-full bg-canvas text-sm font-semibold text-ink-700 grid place-items-center hover:bg-mint-100 hover:text-brand-800">{label}</Link>)}</div>
    </div>}
   </div>
  </div>
 </section>;
}
