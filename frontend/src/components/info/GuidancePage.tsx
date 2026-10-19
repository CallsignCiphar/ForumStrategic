import {pageTemplate} from '@psf/site-content';
import Link from 'next/link';
import {PageHero} from '@/components/PageParts';
import {PageCopy} from '@/components/PageCopy';
import {sitePage} from '@/lib/page-content';
import {pageValues,type CopySection} from '@/lib/page-values';
export async function GuidancePage({pageKey,research=false,actionsAtTop=false}:{pageKey:string;research?:boolean;actionsAtTop?:boolean}){
 const v=pageValues(await sitePage(pageKey)),primary=v.link('primary'),secondary=v.link('secondary');
 const actions=<div className="btn-row"><Link href={primary.href} className="btn btn-primary">{primary.label}</Link><Link href={secondary.href} className="btn btn-outline">{secondary.label}</Link></div>;
 return <><PageHero crumbs={[{name:'Home',href:'/'},...(research?[{name:'Research',href:'/research'}]:[]),{name:v.text('title'),href:pageTemplate(pageKey)!.path}]} eyebrow={v.text('eyebrow')} title={v.text('title')} accent={v.text('accent')} lede={v.text('lede')}>{actionsAtTop&&actions}</PageHero><div className={'container page-body '+(research?'research-guidance':'info-sections')}><article className="static-prose">{v.rows<CopySection>('sections').map((s,i)=><section key={i}><h2>{s.title}</h2><PageCopy text={s.body}/></section>)}{!actionsAtTop&&actions}</article></div></>;
}
