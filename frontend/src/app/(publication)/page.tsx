import {SocialGlyph} from '@/components/SocialLinks';
import {sectionImage} from '@/lib/cms-public';
import {Collaborators} from '@/components/Collaborators';
import {headers} from "next/headers";
import Link from "next/link";
import {ArrowRight,CalendarDays,ChevronRight,Globe,Shield,Landmark,BookOpen,PenLine,Camera,GraduationCap} from "lucide-react";
import {publicPlatformConfig} from "@/lib/platform-config";
import {sitePage,pageMetadata} from "@/lib/page-content";
import {pageValues} from "@/lib/page-values";
import {api} from "@/lib/api";
import {contentHref,topicHref} from "@/lib/site";
import {formatShortDate} from "@/lib/format";
import {ComingSoon} from "@/components/ComingSoon";
import {PublicAd} from "@/components/PublicAd";
import {VideoCards} from "@/components/VideoGallery";
import {FactCheckCardView} from "@/components/factcheck/FactCheckViews";
import {HomeSocial,HomeFollowIcons} from "@/components/home/HomeSocial";
import {JsonLd} from "@/components/JsonLd";
import {graph,homeSchema} from "@/lib/schema";
import {ButtonLink,SectionHeader,Pill,btn} from "@/components/ui";
import {ArticleCard,ArticleRow,Byline,CardCover,FeatureCard,TopicCrumb} from "@/components/cards";
import {HeroArt,HeroPicture} from "@/components/home/HeroArt";
import {AboutPreview} from "@/components/home/AboutPreview";
import {HomeGallery} from '@/components/gallery/HomeGallery';
import {CoveragePreview} from "@/components/home/CoveragePreview";
import {HomeReports} from "@/components/home/HomeReports";
import {ResearchCard} from "@/components/research/ResearchCard";
import {homeStoryKey} from '../../../../shared/home-story';
export const revalidate=120;
export const generateMetadata=async()=>{const config=await publicPlatformConfig(await headers());return config.launch.mode==="coming_soon"?{title:"Coming soon",description:config.launch.message,alternates:{canonical:"/"},robots:{index:false,follow:false}}:pageMetadata("home");};

/** Supplied presentation; publication state, dates, image URLs and all numbers come from real APIs. */
export default async function HomePage(){
 const [coverageBandImage,writeBandImage,heroDesktop,heroMobile]=await Promise.all([sectionImage('home.global-watch'),sectionImage('home.write-cta'),sectionImage('home.hero'),sectionImage('home.hero-mobile')]);
 const configuration=await publicPlatformConfig(await headers());
 if(configuration.launch.mode==="coming_soon")return <ComingSoon launch={configuration.launch}/>;
 const [page,feed,coverage,newsroom,videos,social,gallery]=await Promise.all([sitePage("home"),api.home(),api.coverage().catch(()=>null),api.newsroom({pageSize:4,active:"true"}).then(r=>({...r,unavailable:false})).catch(()=>({items:[],unavailable:true})),api.videos().catch(()=>null),api.social().catch(()=>({channels:[]})),api.galleryHome()]);
 const v=pageValues(page),lead=feed.lead,top=feed.secondary,latest=feed.latest,research=feed.featured.home_research_featured;
 const newsroomLink=v.link("newsroomLink");
 const latestLink=v.link("latestLink");
 const researchLink=v.link("researchLink");
 const videosLink=v.link("videosLink");
 const writerLink=v.link("writerLink");
 const researchEnabled=configuration.modules?.research.enabled===true;
 const secondInvitation=researchEnabled
  ? {Icon:GraduationCap,eyebrow:"Research",title:v.text("researcherTitle"),lede:v.text("researcherLede"),link:v.link("researcherLink")}
  : {Icon:Camera,eyebrow:"Gallery",title:"Share your photographs",lede:"Publish your photographs of Pakistan's air, land and sea in the photographers' arena, credited to you.",link:{href:"/join/photographer",label:"Apply as a photographer"}};
 const used=[lead,...top,...latest].flatMap(item=>item?[homeStoryKey(item)]:[]),justPublished=feed.justPublished.filter(item=>!used.includes(homeStoryKey(item))),icons={defence:Shield,geopolitics:Globe,"national-affairs":Landmark,history:BookOpen};
 const [factFeed,factPage]=await Promise.all([api.factChecks({pageSize:3}).catch(()=>null),sitePage("fact-check").catch(()=>null)]);
 return <>
  <section className="sm:container-site sm:pt-5" aria-label={v.text("title")}><div className="relative overflow-hidden sm:rounded-[32px] bg-brand-900 text-white">{heroDesktop||heroMobile?<HeroPicture desktop={heroDesktop} mobile={heroMobile}/>:<HeroArt/>}
   <div className="relative grid lg:grid-cols-12 gap-8 px-5 sm:px-10 pt-10 sm:pt-14 pb-8 sm:pb-10">
    <div className={v.flag("showNewsroom")?"lg:col-span-7 xl:col-span-8 flex flex-col justify-end min-h-[380px] sm:min-h-[460px]":"lg:col-span-12 flex flex-col justify-end min-h-[380px] sm:min-h-[460px]"}>
     {lead?<><TopicCrumb a={lead} onDark/><h1 className="mt-4 text-white font-serif font-semibold text-[34px] sm:text-[48px] xl:text-[56px] leading-[1.06] tracking-[-0.02em] max-w-3xl text-balance break-words"><Link href={contentHref(lead)} className="text-white hover:text-white hover:underline decoration-mint-300 decoration-2 underline-offset-[6px]">{lead.title}</Link></h1><p className="mt-5 text-lg sm:text-xl text-white/80 leading-relaxed max-w-2xl font-serif line-clamp-4 sm:line-clamp-3">{lead.summary}</p><div className="mt-6 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6"><Byline a={lead} onDark avatar/><ButtonLink href={contentHref(lead)} variant="light" className="rounded-full self-start">Read the {lead.format.toLowerCase()}<ArrowRight className="size-4" aria-hidden/></ButtonLink></div></>:<><h1 className="font-serif font-semibold text-4xl sm:text-5xl text-balance">{v.text("fallbackTitle")}</h1><p className="mt-5 text-lg text-white/80">{v.text("fallbackLede")}</p><div className="mt-6"><ButtonLink href={v.link("fallbackLink").href} variant="light">{v.link("fallbackLink").label}<ArrowRight className="size-4" aria-hidden/></ButtonLink></div></>}
    </div>
    {v.flag("showNewsroom")&&<aside className="lg:col-span-5 xl:col-span-4 rounded-3xl bg-white text-ink-900 shadow-pop p-5 sm:p-6 self-end" aria-labelledby="home-newsroom-heading"><div className="flex items-center justify-between gap-4"><h2 id="home-newsroom-heading" className="flex min-w-0 items-center gap-2 font-serif text-xl font-semibold [overflow-wrap:anywhere]"><span className="size-2.5 shrink-0 rounded-full bg-mint-500" aria-hidden/>{v.text("newsroomTitle")}</h2><Link href={newsroomLink.href} className="min-w-0 max-w-[45%] min-h-11 inline-flex items-center gap-1 text-right text-sm font-semibold text-brand-700 hover:underline"><span className="min-w-0 [overflow-wrap:anywhere]">{newsroomLink.label}</span><ChevronRight className="size-4 shrink-0" aria-hidden/></Link></div><ol className="mt-4 divide-y divide-line" role="list">{newsroom.items.map(item=><li key={item.id}><Link data-newsroom-slug={item.slug} href={"/newsroom/"+item.slug} className="group block py-3.5"><span className="flex items-center gap-2 text-xs text-ink-500">{item.breaking&&<Pill tone="danger" className="h-5 px-2 text-[10px] tracking-wider uppercase">Breaking</Pill>}<time dateTime={item.publishedAt} className="font-semibold text-ink-700 tabular-nums">{formatShortDate(item.publishedAt)}</time>{item.location&&<span className="truncate">{item.location}</span>}</span><span className="mt-1 block font-semibold text-[15px] leading-snug group-hover:text-brand-700 line-clamp-2">{item.headline}</span></Link></li>)}</ol>{!newsroom.items.length&&<p className="py-6 text-sm text-ink-600">{newsroom.unavailable?"Newsroom updates are temporarily unavailable. Please try again shortly.":"Newsroom updates will appear here when published."}</p>}</aside>}
   </div></div></section>
  {v.flag("showQuickTopics")&&(()=>{
   const quick=feed.topics.filter(topic=>topic.showQuickAccess!==false);
   const card=(topic:typeof quick[number])=>{
    const Icon=icons[topic.slug as keyof typeof icons]||Globe,count=feed.topicCounts[topic.slug]||0;
    return <div key={topic.slug} className="qt-card card card-hover p-4 flex items-start gap-3.5 min-w-0">
     <span className="size-11 shrink-0 rounded-2xl bg-mint-100 text-brand-800 grid place-items-center">{topic.icon?<img src={topic.icon.url} alt="" width={28} height={28} className="size-7 object-contain"/>:<Icon className="size-5" aria-hidden/>}</span>
     <div className="min-w-0 flex-1">
      <Link className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 font-semibold text-ink-900 hover:text-brand-700" href={topicHref(topic.slug)}>{topic.name}<span className="text-xs font-medium text-ink-500 tabular-nums">{count} {count===1?'article':'articles'}</span></Link>
      <p className="mt-1 flex flex-wrap items-center gap-y-1 text-[13px] text-ink-500">{topic.subtopics.slice(0,4).map((sub,i)=><span key={sub.slug} className="inline-flex max-w-full items-baseline">{i>0&&<span className="mx-1 shrink-0 text-ink-300" aria-hidden>·</span>}<Link href={topicHref(topic.slug,sub.slug)} className="hover:text-brand-700 [word-break:normal] [overflow-wrap:normal]">{sub.name}</Link></span>)}</p>
     </div>
    </div>;
   };
   const moving=quick.length>1;
   return <nav className="container-site mt-6 sm:mt-8" aria-label="Browse topics">
    <div className={"qt "+(quick.length>4?"qt-always":"qt-mobile")} data-moving={moving||undefined} style={{"--qt-time":Math.max(24,quick.length*9)+"s"} as React.CSSProperties}>
     <div className="qt-track">
      {quick.map(card)}
      {moving&&<div className="qt-dup" aria-hidden inert>{quick.map(topic=>{const el=card(topic);return <div key={topic.slug} className="qt-dup-item">{el}</div>;})}</div>}
     </div>
    </div>
   </nav>;
  })()}
  {v.flag("showTopStories")&&top.length>0&&<section className="container-site mt-14 sm:mt-20"><SectionHeader eyebrow="Editors’ selection" title={v.text("topStoriesTitle")} href="/latest"/><div className="grid lg:grid-cols-12 gap-5 sm:gap-6"><FeatureCard a={top[0]} className="lg:col-span-7 lg:row-span-3"/>{top.slice(1).map(item=><Link key={item.slug} href={contentHref(item)} className="group lg:col-span-5 card card-hover p-4 flex gap-4 items-center"><CardCover a={item} sizes="(max-width:639px) 112px, 144px" className="w-28 sm:w-36 aspect-[4/3] rounded-2xl shrink-0"/><div className="min-w-0"><TopicCrumb a={item}/><h3 className="mt-1.5 font-serif text-[17px] sm:text-lg leading-snug font-semibold text-ink-900 group-hover:text-brand-700 line-clamp-3">{item.title}</h3><p className="mt-1.5 text-[13px] text-ink-500">{formatShortDate(item.publishedAt)}{item.readingMinutes>0?` · ${item.readingMinutes} min read`:""}</p></div></Link>)}</div></section>}
  <div className="container-site mt-14"><PublicAd slotKey="home_leaderboard_1"/></div>
  <AboutPreview statistics={feed.stats} coverage={coverage} followers={social.channels.find(channel=>channel.platform==='youtube')?.followers}/>
  <section className="container-site mt-14 sm:mt-20"><SectionHeader eyebrow="Fresh from the desk" className="[overflow-wrap:anywhere]" title={v.text("latestTitle")} href={latestLink.href} linkLabel={latestLink.label} showLinkLabelOnMobile/><div className="grid lg:grid-cols-12 gap-6"><div className="lg:col-span-8 grid sm:grid-cols-2 gap-5 sm:gap-6">{latest.map(item=><ArticleCard key={item.slug} a={item}/>)}</div><aside className="lg:col-span-4 card p-5 sm:p-6"><h3 className="flex items-center gap-2 font-semibold text-ink-900"><CalendarDays className="size-4 text-brand-600" aria-hidden/>{v.text("recentTitle")}</h3><div className="mt-4 space-y-5">{justPublished.map(item=><ArticleRow key={item.slug} a={item}/>)}</div></aside></div></section>
  <HomeGallery data={gallery}/>
  {v.flag("showCoverage")&&coverage?.config.settings.homeEnabled!==false&&<CoveragePreview backgroundImage={coverageBandImage} initialData={coverage} copy={Object.fromEntries(["coverageEyebrow","coverageTitle","coverageLede","coverageAction","coverageHint"].map(key=>[key,v.text(key)]))}/>}
  {factFeed&&factFeed.items.length>0&&factPage&&(()=>{const f=pageValues(factPage);return <section className="container-site mt-14 sm:mt-20" aria-labelledby="home-fact-check"><div className="fc-home">
   <div className="fc-home-head"><div><span className="fc-home-eyebrow">{f.text("homeEyebrow")}</span><h2 id="home-fact-check">{f.text("homeTitle")}</h2><p>{f.text("homeLede")}</p></div><Link href="/fact-check" className={btn("light","md","rounded-full")}>{f.text("homeLink")}<ArrowRight className="size-4" aria-hidden/></Link></div>
   <div className="fc-home-grid">{factFeed.items.map(item=><FactCheckCardView key={item.slug} item={item}/>)}</div>
  </div></section>;})()}
  {v.flag("showReports")&&<HomeReports reports={feed.reports} title={v.text("reportsTitle")} lede={v.text("reportsLede")} link={v.link("reportsLink")}/>}
  {researchEnabled&&v.flag("showResearch")&&<section className="container-site mt-14 sm:mt-20"><SectionHeader eyebrow="Peer-reviewed" className="[overflow-wrap:anywhere]" title={v.text("researchTitle")} href={researchLink.href} linkLabel={researchLink.label} showLinkLabelOnMobile/>{v.text("researchLede")&&<p className="text-ink-600 mb-6 [overflow-wrap:anywhere]">{v.text("researchLede")}</p>}{research.length>0?<div className="grid md:grid-cols-3 gap-6">{research.map(item=><ResearchCard key={item.slug} paper={item}/>)}</div>:<p className="text-ink-600">Research papers will appear here when published.</p>}</section>}
  <div className="container-site mt-14"><PublicAd slotKey="home_sponsor_carousel"/></div>
  {v.flag("showVideos")&&videos&&(videos.items.length>0||videos.channelUrl)&&<section className="container-site mt-14 sm:mt-20"><SectionHeader eyebrow="From our YouTube channel" className="[overflow-wrap:anywhere]" title={v.text("videosTitle")} href={videosLink.href} linkLabel={videosLink.label} compactLink showLinkLabelOnMobile={videosLink.label !== "All videos"}>
    {v.text("videosLede")&&<p className="mt-2 text-ink-600">{v.text("videosLede")}</p>}
   </SectionHeader>
   {videos.items.length>0&&<VideoCards items={videos.items.slice(0,4)} gridClassName="grid sm:grid-cols-2 lg:grid-cols-4 gap-6"/>}
   {videos.channelUrl&&<a className={btn("secondary","md","mt-6 rounded-full")} href={videos.channelUrl} target="_blank" rel="noopener noreferrer"><SocialGlyph platform="youtube" className="size-4"/>Subscribe on YouTube<span className="sr-only"> (opens in a new tab)</span></a>}
  </section>}
  <Collaborators eyebrow="Working together"/>
  {v.flag("showSocial")&&<HomeSocial channels={social.channels} title={v.text("socialTitle")} link={v.flag("showSocialLink")?v.link("socialLink"):undefined}/>}
  {v.flag("showContribute")&&<section className="container-site mt-14 sm:mt-20 grid md:grid-cols-2 gap-5 leading-normal" aria-label="Contribute to PSF">
   <div className="cms-write-band min-w-0 [overflow-wrap:anywhere] rounded-3xl p-6 sm:p-8 bg-brand-800 text-white">
    {writeBandImage&&<><img src={writeBandImage.url} width={writeBandImage.width} height={writeBandImage.height} alt="" className="cms-write-band-image" loading="lazy"/><div className="cms-write-band-shade"/></>}
    <span className="size-12 rounded-2xl grid place-items-center bg-white/12 text-mint-300"><PenLine className="size-6" aria-hidden/></span>
    <p className="mt-5 eyebrow text-mint-300">Contribute</p>
    <h2 className="mt-2 font-serif text-[28px] font-semibold">{v.text("writerTitle")}</h2>
    <p className="mt-2 max-w-md text-white/80">{v.text("writerLede")}</p>
    <ButtonLink href={writerLink.href} variant="light" className="mt-6 max-w-full h-auto! min-h-11 py-2 rounded-full"><span className="min-w-0 whitespace-normal">{writerLink.label}</span><ArrowRight className="size-4 shrink-0" aria-hidden/></ButtonLink>
   </div>
   <div className="relative overflow-hidden min-w-0 [overflow-wrap:anywhere] rounded-3xl p-6 sm:p-8 bg-white shadow-soft">
    <span className="size-12 rounded-2xl grid place-items-center bg-mint-100 text-brand-800"><secondInvitation.Icon className="size-6" aria-hidden/></span>
    <p className="mt-5 eyebrow text-brand-600">{secondInvitation.eyebrow}</p>
    <h2 className="mt-2 font-serif text-[28px] font-semibold">{secondInvitation.title}</h2>
    <p className="mt-2 max-w-md text-ink-600">{secondInvitation.lede}</p>
    <ButtonLink href={secondInvitation.link.href} className="mt-6 max-w-full h-auto! min-h-11 py-2 rounded-full"><span className="min-w-0 whitespace-normal">{secondInvitation.link.label}</span><ArrowRight className="size-4 shrink-0" aria-hidden/></ButtonLink>
   </div>
  </section>}
  <HomeFollowIcons channels={social.channels}/>
  <JsonLd data={graph(homeSchema(feed))}/>
 </>;
}
