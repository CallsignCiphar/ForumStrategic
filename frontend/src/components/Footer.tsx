import {currentNavigationLink} from '../../../shared/public-route-aliases';
import {ArrowRight,ArrowUp,ChevronDown} from 'lucide-react';
import {SocialLinks} from './SocialLinks';
import type {SocialChannel,Topic} from '@psf/contracts';
import type {PublicPlatformConfig} from '@/lib/platform-config';
import {researchDestination,type PageSnapshot,type LinkValue} from '@psf/site-content';
import {pageValues} from '@/lib/page-values';
import {CookieSettingsButton} from './CookieConsent';
import {StaticImage} from './StaticImage';
import {ButtonLink} from './ui';
import Link from 'next/link';
import {siteHref,topicHref} from '@/lib/site';
/** Supplied footer composition, backed by the actual published CMS navigation. */
export function Footer({topics,general,social=[],content,logo,researchEnabled=false,customLinks=[]}:{topics:Topic[];general:PublicPlatformConfig['general'];social?:SocialChannel[];content:PageSnapshot;logo?:string;researchEnabled?:boolean;customLinks?:LinkValue[]}){
 const v=pageValues(content),siteName=general.siteName,year=new Intl.DateTimeFormat('en-GB',{year:'numeric',timeZone:'Asia/Karachi'}).format(new Date()),action=v.link('action');
 const groups=[{title:v.text('topicsTitle'),links:topics.filter(t=>t.showInNav!==false).map(t=>({label:t.name,href:topicHref(t.slug)}))},...v.rows<{title:string;links:(LinkValue&{visible?:boolean;module?:string})[]}>('columns')].map(group=>({...group,links:[...new Map(group.links.filter(link=>!('visible' in link)||link.visible!==false).filter(link=>researchEnabled||!('module' in link)||link.module!=='research').map(currentNavigationLink).filter(link=>researchEnabled||!researchDestination(link.href)).map(link=>[link.href,link])).values()]})).filter(group=>group.links.length);
 if(customLinks.length){const target=groups.find(group=>group.links.some(link=>link.href==='/about'));if(target){const existing=new Set(target.links.map(link=>link.href));target.links.push(...customLinks.filter(link=>!existing.has(link.href)));}else groups.push({title:'More from PSF',links:customLinks});}
 let preferencesGroup=groups.find(group=>group.links.some(link=>link.href.split(/[?#]/,1)[0]==='/cookies'));
 if(!preferencesGroup){
  preferencesGroup={title:'Privacy choices',links:[]};
  groups.push(preferencesGroup);
 }
 const copyright=v.text('copyright').replaceAll('{year}',String(year)).replaceAll('{siteName}',siteName);
 return <footer data-public-footer className="bg-brand-900 text-white/80 mt-16 sm:mt-24 rounded-t-[32px] sm:rounded-t-[40px] overflow-hidden"><div className="container-site pt-12 sm:pt-16 pb-8">
  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8 pb-10 border-b border-white/10">
   <div className="flex items-start gap-4 max-w-xl"><Link href={siteHref('/')} aria-label={siteName+', home'} className="size-16 shrink-0 rounded-2xl bg-white grid place-items-center p-1.5"><StaticImage src={logo||'/brand/psf-emblem-300.png'} alt="" width={56} height={56} sizes="56px" className="object-contain"/></Link><div><p className="font-serif text-2xl font-semibold text-white">{siteName}</p><p className="mt-1.5 text-[15px] leading-relaxed">{v.text('mission')}</p></div></div>
   <div className="flex flex-wrap gap-3">{(researchEnabled||!researchDestination(action.href))&&<ButtonLink href={action.href} variant="light" className="rounded-full">{action.label}<ArrowRight className="size-4" aria-hidden/></ButtonLink>}<ButtonLink href={researchEnabled?'/research/submit':'/join/photographer'} variant="outline-light" className="rounded-full">{researchEnabled?'Submit research':'Share photographs'}</ButtonLink></div>
  </div>
  <div className="hidden md:grid grid-cols-5 [overflow-wrap:anywhere] gap-6 py-10">{groups.map(group=><nav key={group.title} aria-label={group.title}><h2 className="eyebrow text-mint-300 mb-4">{group.title}</h2><ul className="space-y-2.5 text-[15px]" role="list">{group.links.map(item=><li key={item.href}><Link href={item.href} className="inline-flex items-center min-h-6 hover:text-white hover:underline underline-offset-4 decoration-mint-300">{item.label}</Link></li>)}{group===preferencesGroup&&<li><CookieSettingsButton className="inline-flex items-center min-h-6 text-left hover:text-white hover:underline underline-offset-4 decoration-mint-300"/></li>}</ul></nav>)}</div>
  <nav className="md:hidden py-6 divide-y divide-white/10" aria-label="Footer">{groups.map(group=><details key={group.title} className="group"><summary className="flex items-center justify-between min-h-14 gap-4 cursor-pointer list-none font-semibold text-white [&::-webkit-details-marker]:hidden">{group.title}<ChevronDown className="size-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden/></summary><ul className="pb-4 grid grid-cols-2 gap-x-4 gap-y-1 text-[15px]" role="list">{group.links.map(item=><li key={item.href}><Link href={item.href} className="inline-flex items-center min-h-11 py-1 hover:text-white hover:underline underline-offset-4">{item.label}</Link></li>)}{group===preferencesGroup&&<li><CookieSettingsButton className="inline-flex items-center min-h-11 py-1 text-left hover:text-white hover:underline underline-offset-4"/></li>}</ul></details>)}</nav>
  <div className="pt-6 border-t border-white/10 text-sm flex flex-col items-center gap-4 text-center">
   <div className="flex flex-wrap items-center justify-center gap-2">
    <SocialLinks channels={social} placement="footer"/>
    <a href="#top" className="ml-2 inline-flex max-w-full items-center gap-1.5 min-h-10 px-4 rounded-full bg-white/8 hover:bg-white/15 hover:text-white font-medium focus-visible:outline-white"><ArrowUp className="size-4 shrink-0" aria-hidden/>{v.text('backToTop')}</a>
   </div>
   <p>{copyright}</p>
  </div>
 </div></footer>;
}
