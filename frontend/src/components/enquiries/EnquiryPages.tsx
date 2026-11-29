import {api} from '@/lib/api';
import {SocialCards} from '@/components/SocialLinks';
import {headers} from 'next/headers';
import {publicPlatformConfig} from '@/lib/platform-config';
import {CMSPageHero as PageHero} from '@/components/CMSPageHero';
import {SectionHeader,btn} from '@/components/ui';
import {ArrowDown,ArrowUpRight,BarChart3,ChevronDown,ClipboardCheck,Clock,FileSearch,Globe2,HeartHandshake,LayoutTemplate,Mail,Megaphone,MonitorSmartphone,Newspaper,PenLine,Send,ShieldCheck,Smartphone,SquarePen,Tag,UsersRound} from 'lucide-react';
import {sitePage} from '@/lib/page-content';
import {PublicNumbers} from '@/components/info/PublicNumbers';
import {pageValues,type CopySection} from '@/lib/page-values';
import {PageCopy} from '@/components/PageCopy';
import Link from "next/link";
import type {FormOptions} from "@psf/contracts";
import {researchDestination} from '@psf/site-content';
import {EnquiryForm} from "./EnquiryForm";
import {PolicyView} from "@/components/policy/PolicyView";
import {getPolicy} from "@/lib/policies";
import "./forms.css";
function creativeSize(size:string){return /^\d+\s*[×x]\s*\d+$/.test(size)?size+"px":size;}
/** Choose source library icons from real managed destinations, keeping every configured route. */
function contactRouteIcon(href:string){const path=new URL(href,'https://psf.invalid');if(path.pathname==='/corrections')return SquarePen;if(path.pathname==='/advertise')return Megaphone;if(path.pathname==='/write-for-psf'||path.pathname.startsWith('/research'))return PenLine;const reason=path.searchParams.get('reason')||'';return reason==='Technical issue'?MonitorSmartphone:reason==='Partnerships and events'?HeartHandshake:reason==='Editorial'?Newspaper:Mail;}
type ContactRoute = {title: string; body: string; action: {label: string; href: string}};

function ContactRouteCard({route, secondary = false}: {route: ContactRoute; secondary?: boolean}) {
 const Icon = contactRouteIcon(route.action.href);
 const RouteLink = route.action.href.startsWith('#') || new URL(route.action.href, 'https://psf.invalid').pathname === '/contact' ? 'a' : Link;
 return <RouteLink href={route.action.href} className={`contact-route ${secondary ? 'contact-route-secondary' : 'card card-hover'}`}>
  <span className="contact-route-icon"><Icon size={20} aria-hidden /></span>
  <div className="min-w-0">
   <h3>{route.title}</h3><p>{route.body}</p>
   <span className="contact-route-action">{route.action.label}<ArrowUpRight size={16} aria-hidden /></span>
  </div>
 </RouteLink>;
}

export async function ContactPage({options, reason = ""}: {options: FormOptions; reason?: string}) {
 const [page, configuration] = await Promise.all([sitePage('contact'), publicPlatformConfig(await headers()).catch(() => null)]);
 const v = pageValues(page), directEmail = configuration?.general.contactEmails.contact;
 const routes = v.rows<ContactRoute>('routes').filter(route=>configuration?.modules.research.enabled||
   (!researchDestination(route.action.href)&&!/^research submissions$/i.test(route.title)));
 return <>
  <PageHero compact art={40} cmsKey="contact.hero" crumbs={[{name: 'Home', href: '/'}, {name: 'Contact', href: '/contact'}]}
   eyebrow={v.text('eyebrow') || 'Get in touch'} title={v.text('title')} accent={v.text('accent')} lede={v.text('lede')} />
  <div className="container-site contact-content">
   <section aria-labelledby="routing-title">
    <h2 id="routing-title" className="font-serif text-[26px] font-semibold mb-5">{v.text('routingTitle')}</h2>
    <div className="contact-routes">{routes.slice(0, 4).map((route, index) => <ContactRouteCard key={index} route={route} />)}</div>
   </section>
   <section className="contact-layout" aria-label="Contact the team">
    <div className="contact-form-group"><EnquiryForm key={reason} source="contact" options={options} reason={reason} showPublicEmail={false} /></div>
    <aside className="contact-guidance" aria-label="Contact information">
     {(directEmail || v.text('responseNote')) && <div className="card p-6">
      <h2>Reach us directly</h2>
      <ul className="contact-direct" role="list">
       {directEmail && <li><Mail size={20} aria-hidden /><a href={'mailto:' + directEmail}>{directEmail}</a></li>}
       {v.text('responseNote') && <li><Clock size={20} aria-hidden /><span>{v.text('responseNote')}</span></li>}
      </ul>
     </div>}
     {routes.length > 4 && <div className="card p-6">
      <h2>Other ways to reach us</h2>
      <div className="mt-3 divide-y divide-line">{routes.slice(4).map((route, index) => <ContactRouteCard key={index} route={route} secondary />)}</div>
     </div>}
     <div className="contact-privacy"><ShieldCheck size={24} aria-hidden /><h2>Your details</h2>
      <p>Read how PSF handles enquiry information in our <Link href="/privacy">Privacy Policy</Link>.</p>
     </div>
    </aside>
   </section>
   {configuration?.launch.mode !== 'coming_soon' && <OfficialContactChannels />}
  </div>
 </>;
}

const correctionSteps = [
 {Icon: Send, title: 'You report it', body: 'Send the link, what is wrong and a supporting source.'},
 {Icon: FileSearch, title: 'We check it', body: 'An editor reviews the claim and its evidence.'},
 {Icon: ClipboardCheck, title: 'We fix it', body: 'Accepted corrections appear on the affected publication with a dated note.'},
];

export function CorrectionsPage({options, itemUrl = ""}: {options: FormOptions; itemUrl?: string}) {
 return <>
  <PageHero compact art={31} cmsKey="corrections.hero" tone="mint" crumbs={[{name: 'Home', href: '/'}, {name: 'Corrections', href: '/corrections'}]}
   eyebrow="Accuracy" title="Corrections" lede="We correct mistakes openly. Tell us what is wrong and an editor will review the evidence." />
  <div className="container-site corrections-content">
   <section className="corrections-process" aria-label="How corrections work">
    {correctionSteps.map(({Icon, title, body}) => <article className="card p-5 flex gap-4" key={title}>
     <span className="size-11 shrink-0 rounded-2xl bg-mint-100 text-brand-800 grid place-items-center"><Icon className="size-5" aria-hidden /></span>
     <div><h2 className="font-semibold">{title}</h2><p className="text-sm text-ink-600 mt-0.5">{body}</p></div>
    </article>)}
   </section>
   <div className="corrections-layout">
    <EnquiryForm source="corrections" options={options} itemUrl={itemUrl} />
    <aside className="corrections-guidance">
     <h2>How we handle corrections</h2>
     <ul>
      <li>Every request is reviewed by an editor.</li>
      <li>Published correction notes remain part of the editorial record.</li>
      <li>We may reply by email if we need more information.</li>
      <li>Your request and contact details stay private.</li>
     </ul>
     <Link href="/editorial-policy">Read our editorial policy</Link>
     <Link href="/corrections-policy">Read the corrections policy</Link>
    </aside>
   </div>
  </div>
 </>;
}
export function CopyrightPage({options,itemUrl=""}:{options:FormOptions;itemUrl?:string}){return <PolicyView policy={getPolicy("copyright")!} additional={[{id:"message",label:"Takedown request",content:<EnquiryForm source="copyright" options={options} itemUrl={itemUrl}/>} ]}/>;}
export async function AdvertisePage({options}:{options:FormOptions}){
 const page=await sitePage('advertise'),v=pageValues(page),enquire=v.link('enquire'),audience=v.rows<CopySection>('audience'),audienceIcons=[HeartHandshake,UsersRound,BarChart3,Globe2];
 return <>
  <PageHero art={48} crumbs={[{name:'Home',href:'/'},{name:'Advertise',href:'/advertise'}]} eyebrow={v.text('eyebrow')||'Advertise with us'} title={v.text('title')} accent={v.text('accent')} lede={v.text('lede')} actions={<a href={enquire.href} className={btn('light','md','rounded-full')}>{enquire.label}<ArrowDown size={16} aria-hidden/></a>}/>
  {v.flag('showStatistics')&&<section className="container-site mt-12"><PublicNumbers statistics={page.statistics} title={v.text('statisticsTitle')}/></section>}
  <section className="container-site mt-12 sm:mt-16 grid lg:grid-cols-12 gap-6">
   {v.flag('showAudience')&&<div className="lg:col-span-5"><SectionHeader eyebrow="Audience" title={v.text('audienceTitle')}/><ul className="space-y-3" role="list">{audience.map((item,i)=>{const Icon=audienceIcons[i%audienceIcons.length];return <li key={i} className="card p-5 flex gap-4"><span className="size-11 shrink-0 rounded-2xl bg-mint-100 text-brand-800 grid place-items-center"><Icon size={20} aria-hidden/></span><div><h3 className="font-semibold">{item.title}</h3><p className="text-sm text-ink-600 mt-0.5">{item.body}</p></div></li>;})}</ul></div>}
   <div className={v.flag('showAudience')?'lg:col-span-7':'lg:col-span-12'}><SectionHeader eyebrow="Formats" title={v.text('placementsTitle')}/>{options.placements.length?<div className="grid sm:grid-cols-2 gap-4">{options.placements.map(slot=>{const Icon=slot.key.includes('sidebar')?MonitorSmartphone:slot.key.includes('mobile')?Smartphone:slot.key==='article_inline'?Tag:LayoutTemplate;return <article className="card p-5" key={slot.key}><div className="flex items-start justify-between gap-3"><span className="size-11 shrink-0 rounded-2xl bg-brand-800 text-white grid place-items-center"><Icon size={20} aria-hidden/></span><span className="advertise-placement-size text-xs font-semibold text-brand-700 bg-brand-50 rounded-full px-3 py-1 text-right leading-relaxed">{creativeSize(slot.desktop)} desktop<br/>{slot.mobile==='Not shown'?'No mobile placement':creativeSize(slot.mobile)+' mobile'}</span></div><h3 className="mt-4 font-semibold text-lg">{slot.name}</h3><p className="mt-1 text-sm text-ink-600">{slot.location}</p></article>;})}</div>:<p>No placements are currently open. <Link href="/contact" className="text-link">Contact PSF</Link> to discuss availability.</p>}</div>
  </section>
  <section className="container-site mt-12 grid md:grid-cols-2 gap-6">
   <div className="card p-6 sm:p-8"><ShieldCheck size={32} className="text-brand-700" aria-hidden/><h2 className="mt-4 font-serif text-[26px] font-semibold">{v.text('formatsTitle')}</h2><div className="mt-4 text-ink-700"><PageCopy text={v.text('formatsBody')}/></div><h3 className="mt-6 font-semibold">{v.text('independenceTitle')}</h3><div className="mt-2 text-sm text-ink-600"><PageCopy text={v.text('independenceBody')}/></div></div>
   <div className="rounded-3xl bg-mint-100 p-6 sm:p-8"><h2 className="font-serif text-[26px] font-semibold">{v.text('processTitle')}</h2><ol className="mt-5 space-y-4">{v.rows<CopySection>('steps').map((step,i)=><li className="flex gap-4" key={i}><span className="size-9 shrink-0 rounded-full bg-brand-800 text-white grid place-items-center text-sm font-semibold">{i+1}</span><div className="pt-1"><h3 className="font-semibold">{step.title}</h3><p className="mt-1 text-sm text-ink-700">{step.body}</p></div></li>)}</ol></div>
  </section>
  <section id="enquire" className="container-site mt-12 grid lg:grid-cols-12 gap-6 scroll-mt-28">
   <div className={(v.flag('showFaqs')?'lg:col-span-8':'lg:col-span-12')+' card p-5 sm:p-8 advertise-form'}><EnquiryForm source="advertise" options={options}/></div>
   {v.flag('showFaqs')&&<aside className="lg:col-span-4 space-y-3" aria-labelledby="advertising-questions"><h2 id="advertising-questions" className="font-semibold text-lg mb-2">{v.text('faqTitle')}</h2>{v.rows<CopySection>('faqs').map((faq,i)=><details className="group card px-5" key={i}><summary className="flex items-center justify-between gap-3 min-h-14 py-3 cursor-pointer list-none font-semibold [&::-webkit-details-marker]:hidden">{faq.title}<ChevronDown size={20} className="shrink-0 text-brand-700 transition-transform group-open:rotate-180" aria-hidden/></summary><div className="pb-4 text-ink-600 text-[15px]"><PageCopy text={faq.body}/></div></details>)}</aside>}
  </section>
 </>;
}

async function OfficialContactChannels(){const {channels}=await api.social();const shown=channels.filter(c=>c.directory);return shown.length?<section className="contact-channels"><h2>Official PSF channels</h2><SocialCards channels={shown}/></section>:null;}
