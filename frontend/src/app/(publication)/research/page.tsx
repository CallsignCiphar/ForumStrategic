import Link from 'next/link';
import {ArrowRight} from 'lucide-react';
import {api} from '@/lib/api';
import {sitePage,pageMetadata} from '@/lib/page-content';
import {pageValues,type CopySection} from '@/lib/page-values';
import {Breadcrumbs,EmptyState} from '@/components/PageParts';
import {ResearchCard} from '@/components/research/ResearchCard';

export const revalidate=120;
export const generateMetadata=()=>pageMetadata('research');
const researchTypes:Record<string,string>={
  'research papers':'Research paper', 'policy briefs':'Policy brief', 'emerging scholars':'Emerging Scholars',
};

export default async function ResearchPage(){
  const v=pageValues(await sitePage('research'));
  const [taxonomy,papers,placements]=await Promise.all([
    api.taxonomy(),api.research({pageSize:7}).catch(()=>null),
    api.featured(['research_hub_featured']).catch(()=>null),
  ]);
  const categories=taxonomy.researchCategories;
  const featured=placements?.slots.research_hub_featured[0];
  const lead=featured||papers?.items[0];
  const remaining=papers?.items.filter(p=>p.slug!==lead?.slug).slice(0,6)||[];
  const primary=v.link('primary'),secondary=v.link('secondary'),latest=v.link('latestLink');
  const guidance=v.link('guidance'),process=v.link('processLink'),agreement=v.link('standardsLink');
  const bottom=v.link('bottomPrimary'),join=v.link('bottomSecondary');

  return <div className="research-hub">
    <section className="container collection-hero research-hub-hero">
      <Breadcrumbs items={[{name:'Home',href:'/'},{name:'Research',href:'/research'}]}/>
      <div className="collection-hero-panel">
        {v.text('eyebrow')&&<p className="page-eyebrow">{v.text('eyebrow')}</p>}
        <h1 className="page-title">{v.text('title')}{v.text('accent')&&<> <em>{v.text('accent')}</em></>}</h1>
        <p className="page-lede">{v.text('lede')}</p>
        <div className="research-hero-actions">
          <Link className="btn btn-outline" href={secondary.href}>{secondary.label}</Link>
          <Link className="btn btn-primary" href={primary.href}>{primary.label}</Link>
        </div>
      </div>
    </section>

    <section className="container research-hub-section" aria-labelledby="research-latest">
      <div className="home-section-head">
        <div><h2 id="research-latest">{v.text('latestTitle')}</h2>{v.text('latestLede')&&<p>{v.text('latestLede')}</p>}</div>
        <Link className="text-link" href={latest.href}>{latest.label}<ArrowRight size={16}/></Link>
      </div>
      {papers?.items.length?<>
        {lead&&<div className="research-hub-lead"><ResearchCard paper={lead} editorial/></div>}
        {remaining.length>0&&<div className="research-hub-grid">{remaining.map(p=><ResearchCard key={p.slug} paper={p} editorial/>)}</div>}
      </>:<EmptyState title={papers?'Our research collection is growing':'Research is temporarily unavailable'}>
        <p>{papers?'Papers will appear here after peer review and final editorial approval.':'Please try again shortly.'}</p>
        <Link className="btn btn-outline" href={papers?'/research/submit':'/research'}>{papers?'Prepare a submission':'Try again'}</Link>
      </EmptyState>}
    </section>

    {(categories.length>0||v.flag('showFormats'))&&<section className="container research-hub-section" aria-labelledby="research-categories">
      <div className="home-section-head"><h2 id="research-categories">{v.text('formatsTitle')}</h2></div>
      <div className="research-hub-categories">
        {categories.length?categories.map(c=><article key={c.id}>
          <h3>{c.name}</h3><p>{c.description}</p>
          <Link className="text-link" href={c.path}>Browse {c.name.toLowerCase()}<ArrowRight size={16}/></Link>
        </article>):v.rows<CopySection>('formats').map((format,i)=>{
          const type=researchTypes[format.title.toLowerCase().trim()];
          return <article key={i}><h3>{format.title}</h3><p>{format.body}</p>
            <Link className="text-link" href={type?'/research/papers?'+new URLSearchParams({type}):guidance.href}>
              {type?'Browse '+format.title.toLowerCase():guidance.label}<ArrowRight size={16}/>
            </Link>
          </article>;
        })}
      </div>
    </section>}

    {v.flag('showProcess')&&<section className="container research-hub-section" aria-labelledby="research-process">
      <div className="home-section-head"><div><h2 id="research-process">{v.text('processTitle')}</h2>{v.text('processLede')&&<p>{v.text('processLede')}</p>}</div>
        <Link className="text-link" href={process.href}>{process.label}<ArrowRight size={16}/></Link>
      </div>
      <ol role="list" className="research-hub-steps">{v.rows<CopySection>('steps').map((step,i)=><li key={i}>
        <span>{String(i+1).padStart(2,'0')}</span><h3>{step.title}</h3><p>{step.body}</p>
      </li>)}</ol>
    </section>}

    <section className="container research-hub-section" aria-labelledby="research-standards">
      <div className="home-section-head"><h2 id="research-standards">{v.text('standardsTitle')}</h2></div>
      <ul role="list" className="research-hub-standards">{v.rows<CopySection>('principles').map((principle,i)=><li key={i}>
        <div><h3>{principle.title}</h3><p>{principle.body}</p></div>
      </li>)}</ul>
      <Link className="text-link research-agreement" href={agreement.href}>{agreement.label}<ArrowRight size={16}/></Link>
    </section>

    <section className="container research-hub-closing" aria-labelledby="research-ready"><div className="research-hub-closing-panel">
      <h2 id="research-ready">{v.text('ctaTitle')}</h2><p>{v.text('ctaBody')}</p>
      <div className="research-hero-actions"><Link className="btn btn-light" href={bottom.href}>{bottom.label}</Link>
        <Link className="btn btn-primary" href={join.href}>{join.label}</Link></div>
    </div></section>
  </div>;
}
