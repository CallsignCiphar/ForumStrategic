import {pageTemplate,researchDestination,withoutResearchSentences,type LinkValue} from '@psf/site-content';
import {headers} from 'next/headers';
import Link from 'next/link';
import {ArrowRight,BookMarked,FileCheck2,FileText,LogIn,ShieldCheck,UserPlus} from 'lucide-react';
import {CMSPageHero as PageHero} from '@/components/CMSPageHero';
import {PageCopy} from '@/components/PageCopy';
import {ButtonLink,SectionHeader} from '@/components/ui';
import {sitePage} from '@/lib/page-content';
import {pageValues,type CopySection} from '@/lib/page-values';
import {publicPlatformConfig} from '@/lib/platform-config';

export async function GuidancePage({pageKey,research=false}:{pageKey:string;research?:boolean}){
 const hideResearch=pageKey==='collaborations'&&!(await publicPlatformConfig(await headers())).modules.research.enabled;
 const v=pageValues(await sitePage(pageKey)),primary=v.link('primary'),secondary=v.link('secondary');
 const pathname=(action:LinkValue)=>new URL(action.href,'https://www.forumstrategic.com').pathname;
 const signIn=[primary,secondary].find(action=>pathname(action)==='/sign-in')||{label:'Sign in to submit',href:'/sign-in?next=%2Fportal%2Fresearch%2Fnew'};
 const sections=v.rows<CopySection>('sections').flatMap(section=>{
  if(!hideResearch)return [section];
  const title=section.title.replace(/^Research,\s*/i,'').replace(/^./,letter=>letter.toUpperCase());
  const body=withoutResearchSentences(section.body);
  return body?[{title,body}]:[];
 }),faqs=(v.rows<CopySection>('faqs')??[]).filter(faq=>!hideResearch||!/(?:research|peer[ -]review)/i.test(faq.title)),
 links=(v.rows<{action:LinkValue}>('relatedLinks')??[]).filter(({action})=>!hideResearch||!researchDestination(action.href));
 const more=<>
  {v.flag('showLengths')&&<section><h2>{v.text('lengthsTitle')}</h2><div className="pol-table" role="region" aria-label={v.text('lengthsTitle')} tabIndex={0}><table><thead><tr><th scope="col">Format</th><th scope="col">Length guidance</th></tr></thead><tbody>{v.rows<{format:string;length:string}>('lengths').map((row,i)=><tr key={i}><th scope="row">{row.format}</th><td>{row.length}</td></tr>)}</tbody></table></div></section>}
  {faqs.length>0&&<section className="research-guidance-faq"><h2>{v.text('faqTitle')}</h2>{faqs.map((faq,i)=><details key={i} open><summary>{faq.title}</summary><div><PageCopy text={faq.body}/></div></details>)}</section>}
  {links.length>0&&<nav className="research-guidance-links" aria-label="Related guidance">{links.map(({action},i)=><Link key={i} href={action.href}>{action.label}<ArrowRight className="size-4" aria-hidden/></Link>)}</nav>}
 </>;
 const crumbs=[{name:'Home',href:'/'},...(research?[{name:'Research',href:'/research'}]:[]),{name:v.text('title'),href:pageTemplate(pageKey)!.path}];
 const hero=<PageHero art={research?23:3} crumbs={crumbs} eyebrow={v.text('eyebrow')} title={v.text('title')} accent={v.text('accent')} lede={v.text('lede')}
  actions={research&&[primary,secondary].map((action,index)=>{const path=pathname(action),Icon=path==='/sign-in'?LogIn:path==='/join'||path.startsWith('/join/')?UserPlus:ArrowRight;return <ButtonLink key={index} href={action.href} variant={index===0?'light':'outline-light'}><Icon className="size-4" aria-hidden/>{action.label}</ButtonLink>;})}/>;
 if(research){
  const icons=[FileText,ShieldCheck,UserPlus,BookMarked];
  return <>{hero}
   <section className="container-site mt-12 sm:mt-16">
    <SectionHeader eyebrow="Before you start" title="Requirements" href="/research/peer-review" linkLabel="How peer review works"/>
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{sections.map((section,i)=>{const Icon=icons[i%icons.length];return <section key={i} className="card p-5 sm:p-6">
     <span className="size-11 rounded-2xl bg-mint-100 text-brand-800 grid place-items-center"><Icon className="size-5" aria-hidden/></span><h3 className="mt-4 font-semibold text-lg">{section.title}</h3><div className="mt-1 space-y-3 text-ink-600 leading-relaxed"><PageCopy text={section.body}/></div>
    </section>;})}</div>
   </section>
   <section className="container-site mt-12 sm:mt-16 grid lg:grid-cols-12 gap-6">
    <div className="lg:col-span-7 card p-6 sm:p-8"><h2 className="font-serif text-[26px] font-semibold">What happens after you submit</h2><p className="mt-4 text-ink-600 leading-relaxed">Follow the editorial decision and any revision requests in your contributor portal.</p><ButtonLink href="/research/peer-review" variant="secondary" className="mt-6">How peer review works<ArrowRight className="size-4" aria-hidden/></ButtonLink></div>
    <div className="lg:col-span-5 rounded-3xl bg-mint-100 p-6 sm:p-8 flex flex-col"><FileCheck2 className="size-10 text-brand-700" aria-hidden/><h2 className="mt-4 font-serif text-[26px] font-semibold">Already a Research Writer?</h2><p className="mt-2 text-ink-600">Sign in to start a paper from My Research.</p><div className="mt-auto pt-6 flex flex-wrap gap-3"><ButtonLink href={signIn.href}>{signIn.label}<ArrowRight className="size-4" aria-hidden/></ButtonLink><ButtonLink href="/write-for-psf" variant="secondary">Contributor guide</ButtonLink></div></div>
   </section>
   {(v.flag('showLengths')||faqs.length>0||links.length>0)&&<div className="container-site mt-12 static-prose">{more}</div>}
  </>;
 }
 return <>{hero}<div className="container page-body info-sections"><article className="static-prose">
  {sections.map((section,i)=><section key={i}><h2>{section.title}</h2><PageCopy text={section.body}/></section>)}
  {more}<div className="btn-row">{[primary,secondary].filter(action=>!hideResearch||!researchDestination(action.href)).map((action,index)=><ButtonLink key={action.href} href={action.href} variant={index?'secondary':undefined}>{hideResearch&&action.label==='Contribute research or analysis'?'Contribute analysis':action.label}</ButtonLink>)}</div>
 </article></div></>;
}
