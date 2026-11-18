'use client';
import Link from 'next/link';
import {FileText,ScrollText,GraduationCap,ArrowUpRight,Mail} from 'lucide-react';
import type {PublicAuthorProfile} from '@psf/contracts';
import {ArticleCard,Breadcrumbs,Pagination} from './PageParts';
import {ReportCard} from './ReportCard';
import {ResearchCard} from './research/ResearchCard';
import {Avatar,Cover,Pill} from './ui';
import {useFeatures} from './FeaturesProvider';
/** Actual published attribution and opt-in professional data; no prototype identities. */
export function AuthorProfile({profile:p,preview=false}:{profile:PublicAuthorProfile;preview?:boolean}){
 const features=useFeatures(),base=preview?'/portal/profile/preview':'/authors/'+p.slug,NameHeading=preview?'h2':'h1';
 const href=(family:string,page=1)=>base+(family==='all'&&page===1?'':'?'+new URLSearchParams({...family!=='all'?{family}:{},...page>1?{page:String(page)}:{}}));
 const initials=p.name.split(/\s+/).map(value=>[...value][0]).slice(0,2).join('').toLocaleUpperCase(),counts=([['article','Articles',FileText],['report','Reports',ScrollText],['research','Papers',GraduationCap]] as const).filter(([kind])=>kind!=='research'||features.research);
 return <>
 <header className="sm:container-site sm:pt-5"><div className="relative overflow-hidden bg-white shadow-soft sm:rounded-[32px]">
  <div className="relative h-32 sm:h-48 bg-brand-900">{p.cover?<img src={p.cover.url} alt={p.cover.alt} width={1600} height={400} className="size-full object-cover"/>:<Cover seed={p.slug.length+40} dark kind="contour" className="absolute inset-0"/>}</div>
  <div className="relative -mt-12 px-5 pb-8 sm:-mt-14 sm:px-10">
   {p.photo?<img src={p.photo.url} alt={p.photo.alt} width={104} height={104} className="size-[104px] rounded-full object-cover shadow-lift ring-4 ring-white"/>:<Avatar initials={initials} size={104} className="shadow-lift ring-4 ring-white"/>}
   <div className="mt-4 grid items-end gap-6 lg:grid-cols-12">
    <div className="min-w-0 lg:col-span-8"><NameHeading className="font-serif text-[32px] sm:text-[44px] leading-tight font-semibold tracking-[-0.02em] text-ink-900 break-words">{p.name}</NameHeading>
     {(p.title||p.affiliation||p.kind==='desk')&&<p className="mt-1 text-[17px] font-semibold text-brand-700">{[p.title,p.affiliation].filter(Boolean).join(' · ')||(p.kind==='desk'?'Editorial desk':null)}</p>}
     {p.bio&&<p className="mt-4 max-w-2xl text-[17px] text-ink-600 leading-relaxed">{p.bio}</p>}
     {p.badges.length>0&&<div className="mt-4 flex flex-wrap gap-2">{p.badges.map(badge=><Pill key={badge} tone="mint">{badge}</Pill>)}</div>}
     {(p.links.length>0||p.email)&&<ul className="mt-5 flex flex-wrap gap-2" aria-label="Professional links" role="list">
      {p.links.map(link=><li key={link.url}><a href={link.url} rel="noopener noreferrer nofollow me" target="_blank" className="min-h-11 px-3.5 inline-flex items-center gap-2 rounded-full bg-canvas text-sm font-semibold text-ink-700 hover:bg-mint-100 hover:text-brand-800">{link.label}<ArrowUpRight className="size-4" aria-hidden/><span className="sr-only"> (opens in a new tab)</span></a></li>)}
      {p.email&&<li><a href={'mailto:'+p.email} className="min-h-11 px-3.5 inline-flex items-center gap-2 rounded-full bg-canvas text-sm font-semibold text-brand-800 hover:bg-mint-100"><Mail className="size-4 shrink-0" aria-hidden/>Email<span className="sr-only"> {p.name}</span></a></li>}
     </ul>}
    </div>
    <dl className="grid grid-cols-3 gap-3 lg:col-span-4">{counts.map(([kind,label,Icon])=><div key={kind} className="rounded-2xl bg-canvas p-3 text-center sm:p-4"><Icon className="mx-auto size-5 text-brand-600" aria-hidden/><dd className="mt-1 font-serif text-2xl font-semibold tabular-nums">{p.counts[kind]}</dd><dt className="text-xs text-ink-500">{label}</dt></div>)}</dl>
   </div>
  </div>
 </div></header>
 {!preview&&<div className="container-site mt-6"><Breadcrumbs items={[{name:'Home',href:'/'},{name:'Authors',href:'/search?scope=articles'},{name:p.name,href:base}]}/></div>}
 {p.expertise.length>0&&<div className="container-site mt-4"><ul className="flex flex-wrap gap-2" aria-label="Areas of expertise" role="list">{p.expertise.map(item=><li key={item.slug}><span className="inline-flex min-h-9 px-4 items-center rounded-full bg-white shadow-soft text-sm font-semibold text-brand-800">{item.name}</span></li>)}</ul></div>}
 <div className="container-site mt-8 sm:mt-10"><h2 className="mb-5 font-serif text-[28px] font-semibold">Published work</h2>{p.fullBio&&<section className="card p-6 sm:p-8 mb-8"><h2 className="font-serif text-2xl font-semibold">About {p.name}</h2><p className="mt-4 whitespace-pre-line text-ink-600 leading-relaxed max-w-3xl">{p.fullBio}</p></section>}<nav className="flex flex-wrap gap-2 mb-7" aria-label="Published work"><Link href={href('all')} aria-current={p.family==='all'?'page':undefined} className={'inline-flex items-center min-h-11 gap-2 px-4 rounded-full text-sm font-semibold '+(p.family==='all'?'bg-brand-800 text-white':'bg-white text-ink-600 ring-1 ring-line')}>All work<span className="tabular-nums">{p.counts.all}</span></Link>{counts.map(([kind,label,Icon])=><Link key={kind} href={href(kind)} aria-current={p.family===kind?'page':undefined} className={'inline-flex items-center min-h-11 gap-2 px-4 rounded-full text-sm font-semibold '+(p.family===kind?'bg-brand-800 text-white':'bg-white text-ink-600 ring-1 ring-line')}><Icon className="size-4" aria-hidden/>{label}<span className="tabular-nums">{p.counts[kind]}</span></Link>)}</nav>{p.items.length>0?<div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">{p.items.map(item=>item.publicationKind==='research'?<ResearchCard key={item.slug} paper={item}/>:item.publicationKind==='report'||!item.publicationKind&&item.format==='Report'?<ReportCard key={item.slug} article={item}/>:<ArticleCard key={item.slug} article={item}/>)}</div>:<div className="card p-8 sm:p-12 text-center"><h2 className="font-serif text-2xl font-semibold">No publications in this section yet</h2><p className="mt-3 text-ink-600">Published work will appear here when available.</p></div>}<Pagination page={p.page} pageCount={p.pageCount} hrefFor={page=>href(p.family,page)}/></div></>;
}
