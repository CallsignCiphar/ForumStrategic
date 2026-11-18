import Link from 'next/link';
import {ArrowRight,BadgeCheck,BookOpenCheck,GraduationCap,FileSearch,LockKeyhole,Microscope,Scale,Send,Sprout,UsersRound} from 'lucide-react';
import {ButtonLink,Cover,SectionHeader} from '@/components/ui';
import {api} from '@/lib/api';
import {sitePage,pageMetadata} from '@/lib/page-content';
import {pageValues,type CopySection} from '@/lib/page-values';
import {EmptyState} from '@/components/PageParts';
import {CMSPageHero} from '@/components/CMSPageHero';
import {ResearchCard} from '@/components/research/ResearchCard';

export const revalidate=120;
export const generateMetadata=()=>pageMetadata('research');
const formatIcons=[Microscope,BookOpenCheck,Sprout];
const procedureIcons=[GraduationCap,Send,FileSearch,BadgeCheck];
const standardsIcons=[UsersRound,Scale,LockKeyhole,BookOpenCheck];
const reviewRoles=[{icon:GraduationCap,label:'Academic reviewer'},{icon:UsersRound,label:'PSF reviewer'},{icon:Scale,label:'Open standards'}];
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

  const formats=categories.length?categories.map(category=>({title:category.name,description:category.description,href:category.path,label:'Browse '+category.name.toLowerCase()})):v.rows<CopySection>('formats').map(format=>{
    const type=researchTypes[format.title.toLowerCase().trim()];
    return{title:format.title,description:format.body,href:type?'/research/papers?'+new URLSearchParams({type}):guidance.href,label:type?'Browse '+format.title.toLowerCase():guidance.label};
  });
  return <>
    <CMSPageHero cmsKey="research.hero" art={17} crumbs={[{name:'Home',href:'/'},{name:'Research',href:'/research'}]}
      eyebrow={v.text('eyebrow')} title={v.text('title')} accent={v.text('accent')} lede={v.text('lede')}
      actions={<><ButtonLink variant="light" href={primary.href}>{primary.label}<ArrowRight className="size-4" aria-hidden/></ButtonLink><ButtonLink variant="outline-light" href={secondary.href}>{secondary.label}</ButtonLink></>}
      illustration={<div className="grid grid-cols-3 gap-3">{reviewRoles.map(({icon:Icon,label})=><div key={label} className="rounded-2xl bg-white/10 ring-1 ring-white/15 p-3 sm:p-4 text-center backdrop-blur-sm"><Icon className="size-6 mx-auto text-mint-300" aria-hidden/><p className="mt-2 text-sm font-medium [overflow-wrap:anywhere]">{label}</p></div>)}</div>}/>

    <section className="container-site mt-12 sm:mt-16" aria-labelledby="research-latest">
      <SectionHeader eyebrow="New" headingId="research-latest" title={v.text('latestTitle')} href={latest.href} linkLabel={latest.label}>{v.text('latestLede')&&<p className="mt-2 text-ink-600">{v.text('latestLede')}</p>}</SectionHeader>
      {lead?<div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7"><ResearchCard paper={lead} editorial featured/></div>
        {remaining.length>0&&<div className="lg:col-span-5 grid gap-5">{remaining.map(paper=><ResearchCard key={paper.slug} paper={paper} editorial/>)}</div>}
      </div>:<EmptyState title={papers?'Our research collection is growing':'Research is temporarily unavailable'}>
        <p>{papers?'Papers will appear here after peer review and final editorial approval.':'Please try again shortly.'}</p>
        <ButtonLink variant="secondary" href={papers?'/research/submit':'/research'}>{papers?'Prepare a submission':'Try again'}</ButtonLink>
      </EmptyState>}
    </section>

    {(categories.length>0||v.flag('showFormats'))&&<section className="container-site mt-12 sm:mt-16" aria-labelledby="research-categories">
      <SectionHeader eyebrow="Browse" headingId="research-categories" title={v.text('formatsTitle')}/>
      <div className="grid md:grid-cols-3 gap-4">{formats.map((format,i)=>{
        const Icon=formatIcons[i%formatIcons.length];
        return <Link key={format.title} href={format.href} className="group relative overflow-hidden rounded-3xl bg-brand-900 text-white p-6 min-h-[220px] flex flex-col card-hover">
          <Cover seed={100+i} dark kind={(['contour','waves','grid'] as const)[i%3]} className="absolute inset-0 opacity-90"/>
          <span className="relative size-12 rounded-2xl bg-white/12 text-mint-300 grid place-items-center"><Icon className="size-6" aria-hidden/></span>
          <span className="relative mt-auto pt-4"><span className="block font-serif text-2xl font-semibold">{format.title}</span><span className="block mt-1 text-white/75 text-[15px]">{format.description}</span><span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-mint-300">{format.label}<ArrowRight className="size-4 transition group-hover:translate-x-0.5" aria-hidden/></span></span>
        </Link>;
      })}</div>
    </section>}

    {v.flag('showProcess')&&<section className="container-site mt-12 sm:mt-16" aria-labelledby="research-process">
      <div className="rounded-[28px] sm:rounded-[32px] bg-mint-100 p-5 sm:p-10">
        <SectionHeader eyebrow="For authors" headingId="research-process" title={v.text('processTitle')} href={process.href} linkLabel={process.label}>{v.text('processLede')&&<p className="mt-2 text-ink-600">{v.text('processLede')}</p>}</SectionHeader>
        <ol role="list" className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">{v.rows<CopySection>('steps').map((step,i)=>{
          const Icon=procedureIcons[i%procedureIcons.length];
          return <li key={i} className="card p-5"><div className="flex items-center justify-between"><span className="size-11 rounded-2xl bg-brand-800 text-white grid place-items-center"><Icon className="size-5" aria-hidden/></span><span className="font-serif text-3xl font-semibold text-brand-300" aria-hidden>{i+1}</span></div><h3 className="mt-4 font-semibold text-lg">{step.title}</h3><p className="mt-1 text-sm text-ink-600 leading-relaxed">{step.body}</p></li>;
        })}</ol>
      </div>
    </section>}

    <section className="container-site mt-12 sm:mt-16 grid lg:grid-cols-12 gap-6" aria-labelledby="research-standards">
      <div className="lg:col-span-7 card p-6 sm:p-8">
        <p className="eyebrow text-brand-600">Our standards</p><h2 id="research-standards" className="mt-2 font-serif text-[26px] sm:text-[30px] font-semibold">{v.text('standardsTitle')}</h2>
        <ul role="list" className="mt-6 grid sm:grid-cols-2 gap-3">{v.rows<CopySection>('principles').map((principle,i)=>{
          const Icon=standardsIcons[i%standardsIcons.length];
          return <li key={i} className="rounded-2xl bg-canvas p-4 flex gap-3"><span className="size-10 shrink-0 rounded-xl bg-white text-brand-800 grid place-items-center shadow-soft"><Icon className="size-5" aria-hidden/></span><div><h3 className="font-semibold">{principle.title}</h3><p className="text-sm text-ink-600 mt-0.5">{principle.body}</p></div></li>;
        })}</ul>
        <Link href={agreement.href} className="mt-5 inline-flex min-h-11 items-center gap-2 font-semibold text-brand-700 hover:underline">{agreement.label}<ArrowRight className="size-4" aria-hidden/></Link>
      </div>
      <div className="lg:col-span-5 relative overflow-hidden rounded-3xl bg-brand-800 text-white p-6 sm:p-8 flex flex-col">
        <Cover seed={111} dark kind="radar" className="absolute inset-0 opacity-70"/>
        <h2 className="relative font-serif text-[28px] font-semibold">{v.text('ctaTitle')}</h2><p className="relative mt-2 text-white/80">{v.text('ctaBody')}</p>
        <div className="relative mt-auto pt-8 flex flex-wrap gap-3"><ButtonLink href={bottom.href} variant="light">{bottom.label}</ButtonLink><ButtonLink href={join.href} variant="outline-light">{join.label}</ButtonLink></div>
      </div>
    </section>
  </>;
}
