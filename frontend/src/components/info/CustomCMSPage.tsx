import Link from 'next/link';
import {pageImageKey,pageTemplate,policySections,type ImageValue,type PageSnapshot} from '@psf/site-content';
import {PageHero} from '../PageParts';
import {PageCopy} from '../PageCopy';
import {Collaborators} from '../Collaborators';
import {StaticImage} from '../StaticImage';
import {DocumentPage} from '../policy/DocumentPage';
import './custom-cms.css';
export type CMSBlock={id:string;kind:string;section?:string;title?:string;body?:string;lede?:string;image?:ImageValue|null;items?:Record<string,string>[];action?:{label:string;href:string}};
export function CustomCMSPage({page}:{page:PageSnapshot}){
 const t=pageTemplate(page.key)!,f=page.content.fields,title=String(f.title),summary=String(f.summary||''),blocks=(f.blocks||[]) as CMSBlock[];
 if(t.policy){const sections=policySections(String(f.body||''));return <DocumentPage title={title} summary={summary} currentHref={t.path} updated={page.publishedAt||undefined} items={sections.filter(s=>s.title).map(s=>({id:s.id,label:s.title}))}>{sections.map(section=><section key={section.id} className="pol-sec" id={section.id}>{section.title&&<h2>{section.title}</h2>}<PageCopy text={section.body}/></section>)}</DocumentPage>;}
 const hero=blocks.find(block=>block.kind==='HERO');
 return <>{!hero&&<PageHero crumbs={[{name:'Home',href:'/'},{name:title,href:t.path}]} title={title} lede={summary}/>} {blocks.map(block=><CMSContentBlock key={block.id} block={block} page={page} title={title} path={t.path}/>)}</>;
}
/** Shared renderer for typed page blocks; no arbitrary components, HTML or embeds. */
export function CMSContentBlock({block,page,title,path}:{block:CMSBlock;page:PageSnapshot;title:string;path:string}){
 const image=block.image?page.media[pageImageKey(block.image)]:null;
 if(block.kind==='HERO')return <PageHero crumbs={[{name:'Home',href:'/'},{name:title,href:path}]} title={block.title||title} lede={block.lede||''} backgroundImage={image?{...image,width:image.width||2400,height:image.height||1200,alt:block.image?.alt||''}:undefined}/>;
 if(block.kind==='COLLABORATORS')return <Collaborators title={block.title||undefined}/>;
 return <section id={'block-'+block.id} className={'container-site custom-cms-section custom-cms-'+block.kind.toLowerCase()}>
  {block.kind==='IMAGE_TEXT'?<div className="custom-cms-image-text"><div>{block.title&&<h2>{block.title}</h2>}<PageCopy text={block.body||''}/></div>{image&&<StaticImage src={image.url} alt={block.image?.alt||''} width={image.width||1600} height={image.height||1200} sizes="(max-width:767px) 100vw, 50vw"/>}</div>:<>
   {block.kind==='FAQS'&&page.key==='about'?<div><p className="eyebrow text-brand-600">Questions</p><h2 className="mt-2">{block.title||'Frequently asked'}</h2><p className="mt-3 text-ink-600">Can’t find what you need? <Link href="/contact" className="font-semibold underline underline-offset-4 text-brand-700">Get in touch</Link>.</p></div>:block.title&&<h2>{block.title}</h2>}
   {block.kind==='RICH_TEXT'&&<div className="custom-cms-rich">{policySections(block.body||'').map(section=><div key={section.id}>{section.title&&<h3>{section.title}</h3>}<PageCopy text={section.body}/></div>)}</div>}
   {block.kind==='CARDS'&&<div className="custom-cms-cards">{block.items?.map((item,index)=><article key={index} className="card p-6"><h3>{item.title}</h3><PageCopy text={item.body}/>{item.href&&<Link href={item.href} className="custom-cms-link">Read more<span className="sr-only"> about {item.title}</span> →</Link>}</article>)}</div>}
   {block.kind==='TIMELINE'&&<ol className="custom-cms-timeline" role="list">{block.items?.map((item,index)=><li key={index}><span>{item.year}</span><div><h3>{item.title}</h3><PageCopy text={item.body}/></div></li>)}</ol>}
   {block.kind==='FAQS'&&<div className="cms-faq-items">{block.items?.map((item,index)=><details key={index}><summary>{item.question}</summary><div><PageCopy text={item.answer}/></div></details>)}</div>}
   {block.kind==='CTA'&&<div className="custom-cms-callout"><PageCopy text={block.body||''}/>{block.action&&<Link className="btn btn-primary" href={block.action.href}>{block.action.label}</Link>}</div>}
  </>}
 </section>;
}
