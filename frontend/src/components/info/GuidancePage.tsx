import {pageTemplate,type LinkValue} from '@psf/site-content';
import Link from 'next/link';
import {CMSPageHero as PageHero} from '@/components/CMSPageHero';
import {PageCopy} from '@/components/PageCopy';
import {sitePage} from '@/lib/page-content';
import {pageValues,type CopySection} from '@/lib/page-values';

export async function GuidancePage({pageKey,research=false,actionsAtTop=false}:{pageKey:string;research?:boolean;actionsAtTop?:boolean}){
 const v=pageValues(await sitePage(pageKey)),primary=v.link('primary'),secondary=v.link('secondary'),submission=pageKey==='submit-paper';
 const faqs=v.rows<CopySection>('faqs')??[],links=v.rows<{action:LinkValue}>('relatedLinks')??[];
 const actions=<div className="btn-row"><Link href={primary.href} className="btn btn-primary">{primary.label}</Link><Link href={secondary.href} className="btn btn-outline">{secondary.label}</Link></div>;
 return <div className={submission?'research-submission-guide':undefined}>
  <PageHero narrow={submission} crumbs={[{name:'Home',href:'/'},...(research?[{name:'Research',href:'/research'}]:[]),{name:v.text('title'),href:pageTemplate(pageKey)!.path}]} eyebrow={v.text('eyebrow')} title={v.text('title')} accent={v.text('accent')} lede={v.text('lede')}>{actionsAtTop&&actions}</PageHero>
  <div className={'container page-body '+(research?'research-guidance':'info-sections')}><article className="static-prose">
   {v.rows<CopySection>('sections').map((section,i)=><section key={i}><h2>{section.title}</h2><PageCopy text={section.body}/></section>)}
   {v.flag('showLengths')&&<section><h2>{v.text('lengthsTitle')}</h2><div className="pol-table" role="region" aria-label={v.text('lengthsTitle')} tabIndex={0}><table><thead><tr><th scope="col">Format</th><th scope="col">Length guidance</th></tr></thead><tbody>{v.rows<{format:string;length:string}>('lengths').map((row,i)=><tr key={i}><th scope="row">{row.format}</th><td>{row.length}</td></tr>)}</tbody></table></div></section>}
   {faqs.length>0&&<section className="research-guidance-faq"><h2>{v.text('faqTitle')}</h2>{faqs.map((faq,i)=><details key={i} open><summary>{faq.title}</summary><div><PageCopy text={faq.body}/></div></details>)}</section>}
   {links.length>0&&<nav className="research-guidance-links" aria-label="Related research guidance">{links.map(({action},i)=><Link key={i} href={action.href}>{action.label} <span aria-hidden>→</span></Link>)}</nav>}
   {!actionsAtTop&&actions}
  </article></div>
 </div>;
}
