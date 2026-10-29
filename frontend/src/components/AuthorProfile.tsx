import Link from 'next/link';
import {FileText,ScrollText,GraduationCap,House} from 'lucide-react';
import type {PublicAuthorProfile} from '@psf/contracts';
import {ArticleCard,Pagination} from './PageParts';
import {ReportCard} from './ReportCard';
import {ResearchCard} from './research/ResearchCard';
import '@/styles/author.css';
export function AuthorProfile({profile,preview=false}:{profile:PublicAuthorProfile;preview?:boolean}){
 const p=profile,base=preview?'/portal/profile/preview':'/authors/'+p.slug,NameHeading=preview?'h2':'h1';
 const href=(family:string,page=1)=>base+(family==='all'&&page===1?'':'?'+new URLSearchParams({...family!=='all'?{family}:{},...page>1?{page:String(page)}:{}}));
 const initials=p.name.split(/\s+/).map(v=>[...v][0]).slice(0,2).join('').toLocaleUpperCase();
 const counts=([["article","Articles",FileText],["report","Reports",ScrollText],["research","Papers",GraduationCap]] as const);
 return <><header className="author-profile-hero"><div className="container author-profile-card">
  <div className="author-profile-cover" aria-hidden/>
  <div className="author-profile-heading">{p.photo?<img className="author-profile-avatar" src={p.photo.url} alt={p.photo.alt} width={120} height={120}/>:<span className="author-profile-avatar" aria-hidden>{initials}</span>}
   <div className="author-profile-copy">{p.kind==='desk'&&<p className="eyebrow">Editorial desk</p>}<NameHeading className="author-profile-name">{p.name}</NameHeading>{(p.title||p.affiliation)&&<p className="author-profile-role">{[p.title,p.affiliation].filter(Boolean).join(' · ')}</p>}{p.department&&<p className="small">{p.department}</p>}{p.badges.length>0&&<div className="author-profile-badges">{p.badges.map(b=><span key={b}>{b}</span>)}</div>}{p.bio&&<p className="author-profile-bio">{p.bio}</p>}{p.links.length>0&&<ul className="author-profile-links" aria-label="Professional links">{p.links.map(l=><li key={l.label}><a href={l.url} rel="noopener noreferrer me" target="_blank">{l.label}<span className="sr-only"> (opens in a new tab)</span></a></li>)}</ul>}{p.photo&&<p className="author-photo-credit">Photo: {p.photo.credit}</p>}</div>
   <dl className="author-profile-stats">{counts.map(([key,label,Icon])=><div key={key}><Icon size={20} aria-hidden/><dt>{label}</dt><dd>{p.counts[key]}</dd></div>)}</dl>
  </div></div></header>
 <section className="container author-profile-work" aria-label="Published work">
  <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/" aria-label="Home"><House size={14} aria-hidden/></Link><span aria-hidden>›</span><span>Authors</span><span aria-hidden>›</span><span aria-current="page">{p.name}</span></nav>
  {p.expertise.length>0&&<ul className="author-profile-expertise" aria-label="Areas of expertise">{p.expertise.map(t=><li key={t.slug}>{t.name}</li>)}</ul>}
  <h2>Published work</h2><nav className="author-profile-tabs" aria-label="Publication types">{([['all','All'],['article','Articles'],['report','Reports'],['research','Research']] as const).map(([key,label])=><Link key={key} href={href(key)} aria-current={p.family===key?'page':undefined}>{label}<span>{p.counts[key]}</span></Link>)}</nav>
  {p.items.length?<div className="author-profile-grid">{p.items.map(a=>(a.publicationKind==="research"?<ResearchCard key={a.slug} paper={a}/>:a.publicationKind==="report"||!a.publicationKind&&a.format==="Report"?<ReportCard key={a.slug} article={a}/>:<ArticleCard key={a.slug} article={a} as="h3"/>))}</div>:<div className="author-profile-empty"><h3>{p.counts.all?'No publications in this section yet':'No published work yet'}</h3><p>{p.counts.all?'Choose another publication type to see more work.':'Published work will appear here.'}</p></div>}<Pagination page={p.page} pageCount={p.pageCount} hrefFor={page=>href(p.family,page)}/></section></>;

}
