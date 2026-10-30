import {headers} from 'next/headers';
import {publicPlatformConfig} from '@/lib/platform-config';
import {ComingSoon} from '@/components/ComingSoon';
import {preload} from "react-dom";
import {AboutPreview} from '@/components/home/AboutPreview';
import {TopicDesks} from '@/components/home/TopicDesks';
import {sitePage,pageMetadata} from '@/lib/page-content';
import {pageValues} from '@/lib/page-values';
import {VideoCards} from "@/components/VideoGallery";
import {SocialFeed} from "@/components/SocialChannels";
import {PublicationDate} from '@/components/PublicationSettings';
import {PublicAd} from "@/components/PublicAd";
import {StaticImage as Image} from "@/components/StaticImage";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CoveragePreview } from "@/components/home/CoveragePreview";
import { NewsroomTicker } from "@/components/home/NewsroomTicker";
import { JsonLd } from "@/components/JsonLd";
import { ReportCard } from "@/components/ReportCard";
import { ResearchCard } from "@/components/research/ResearchCard";
import { ArticleCard } from "@/components/PageParts";
import { Byline, Headline, Kicker, StoryImage } from "@/components/Story";
import { api } from "@/lib/api";
import { graph, homeSchema } from "@/lib/schema";
import { authorHref, contentHref, topicHref } from "@/lib/site";

export const revalidate = 120;
export const generateMetadata=async()=>{const config=await publicPlatformConfig(await headers());return config.launch.mode==='coming_soon'?{title:'Coming soon',description:config.launch.message,alternates:{canonical:'/'},robots:{index:false,follow:false}}:pageMetadata('home');};

export default async function HomePage() {
  const configuration=await publicPlatformConfig(await headers());
  if(configuration.launch.mode==='coming_soon')return <ComingSoon launch={configuration.launch}/>;
  // Discover the above-the-fold CSS hero before the stylesheet finishes loading.
  preload("/brand/v2-hero.svg", {as:"image",fetchPriority:"high"});
  // Load independent public reads together to avoid a server waterfall.
  const [page, feed, coverage, newsroom, videos, social] = await Promise.all([
    sitePage('home'), api.home(), api.coverage().catch(()=>null),
    api.newsroom({ pageSize: 12, active: "true" }).then((r) => ({ ...r, unavailable: false })).catch(() => ({ items: [], unavailable: true })),
    api.videos().catch(()=>null),api.social().catch(()=>({channels:[]})),
  ]);
  const v=pageValues(page);
  const {topics,desks,reports,justPublished}=feed;
  const top=feed.secondary,latest=feed.latest,research=feed.featured.home_research_featured;
  const lead = feed.lead;
  const ProcessHeading = v.flag('showResearch') ? 'h3' : 'h2';
  const contributors=[...new Map([...top,...latest,...research].flatMap(a=>(a.publicationAuthors||[]).filter(person=>person.profileSlug).map(person=>[person.profileSlug!,person] as const))).values()].slice(0,6);

  return (
    <>
      <h1 className="sr-only">{v.text('title')}</h1>
      <section className="home-front" aria-label="Lead story and newsroom">
        <div className="container home-front-grid" data-newsroom={v.flag('showNewsroom')}>
          {lead?<article className="home-lead">
            <div className="home-lead-content">
              <Kicker article={lead} />
              <Headline article={lead} as="h2" size="xl" />
              <p className="home-lead-dek">{lead.summary}</p>
              <div className="home-lead-bottom"><Byline article={lead} /><Link className="btn btn-outline" href={contentHref(lead)}>Read {lead.format === "News" ? "the story" : "the " + lead.format.toLowerCase()} <ArrowRight size={16} strokeWidth={1.5} /></Link></div>
            </div>
          </article>:<div className="home-lead"><div className="home-lead-content"><h2>{v.text('fallbackTitle')}</h2><p>{v.text('fallbackLede')}</p><Link className="btn btn-outline" href={v.link('fallbackLink').href}>{v.link('fallbackLink').label} <ArrowRight size={16}/></Link></div></div>}
          {v.flag('showNewsroom')&&<NewsroomTicker title={v.text('newsroomTitle')} action={v.link('newsroomLink')} items={newsroom.items} unavailable={newsroom.unavailable} />}
        </div>
      </section>
      {v.flag('showQuickTopics')&&<nav className="home-quick" aria-label="Browse topics">
        <div className="container home-quick-grid">
          {topics.filter(t=>t.showQuickAccess!==false).slice(0, 6).map((t) => {
            const count = feed.topicCounts[t.slug]||0;
            return <div key={t.slug} className="home-quick-topic"><div className="home-quick-title">{t.icon&&<Image src={t.icon.url} alt="" width={22} height={22}/>}<Link href={topicHref(t.slug)}>{t.name}</Link><span>{count} articles</span></div><ul role="list" className="home-quick-links">{t.subtopics.slice(0, 4).map((s) => <li key={s.slug}><Link href={topicHref(t.slug, s.slug)}>{s.name}</Link></li>)}</ul></div>;
          })}
        </div>
      </nav>}
      {v.flag('showTopStories')&&top.length > 0 && <HomeSection id="top-stories" title={v.text('topStoriesTitle')}>
        <div className="home-top-grid"><article className="home-top-feature"><StoryImage article={top[0]} ratio="3x2" sizes="(max-width: 767px) 100vw, 720px" /><Kicker article={top[0]} /><Headline article={top[0]} size="md" /><p className="dek">{top[0].summary}</p><Byline article={top[0]} /></article>
          <div className="home-top-list">{top.slice(1).map((a) => <article className="home-top-card" key={a.slug}><StoryImage article={a} sizes="(max-width:767px) 112px, (max-width:1023px) 33vw, 210px" ratio="3x2"/><div><Kicker article={a} compact/><Headline article={a} size="sm"/><p className="dek clamp-4">{a.summary}</p><Byline article={a} short/></div></article>)}</div>
        </div>
      </HomeSection>}
      <div className="container"><PublicAd slotKey="home_leaderboard_1"/></div>
      <AboutPreview statistics={feed.stats} coverage={coverage}/>
      <HomeSection id="latest-coverage" title={v.text('latestTitle')} href={v.link('latestLink').href} linkLabel={v.link('latestLink').label}>
        <div className="home-latest-grid"><div className="home-latest-cards">{latest.map((a) => <ArticleCard key={a.slug} article={a} />)}</div>
          <aside className="home-just-published" aria-labelledby="just-published"><h3 id="just-published">{v.text('recentTitle')}</h3><ol role="list">{justPublished.map((a) => <li key={a.slug}><span>{a.publicationLabel||a.format} · <time dateTime={a.publishedAt}><PublicationDate value={a.publishedAt}/></time></span><Link href={contentHref(a)}>{a.title}</Link></li>)}</ol><Link className="text-link" href={v.link('latestLink').href}>{v.link('latestLink').label} <ArrowRight size={16} /></Link></aside>
        </div>
      </HomeSection>
      {v.flag('showCoverage')&&coverage?.config.settings.homeEnabled!==false&&<CoveragePreview copy={Object.fromEntries(['coverageEyebrow','coverageTitle','coverageLede','coverageAction','coverageHint'].map(k=>[k,v.text(k)]))} initialData={coverage} />}
      {v.flag('showDesks')&&<TopicDesks desks={desks}/>}
      {v.flag('showReports')&&reports.length > 0 && <HomeSection id="reports" title={v.text('reportsTitle')} lede={v.text('reportsLede')} href={v.link('reportsLink').href} linkLabel={v.link('reportsLink').label}><nav className="chips home-report-categories" aria-label="Report categories">{feed.reportCategories.map(c=><Link className="chip" key={c.id} href={c.path}>{c.name}</Link>)}</nav><div className="home-reports-grid"><ReportCard article={reports[0]} featured priority={false} headingLevel="h3"/><div className="home-report-list">{reports.slice(1).map(a=><ReportCard key={a.slug} article={a}/>)}</div></div></HomeSection>}
      {(v.flag('showResearch')||v.flag('showProcess'))&&<section className="home-research" aria-labelledby={v.flag('showResearch') ? 'research-heading' : 'research-process-heading'}><div className="container">
        {v.flag('showResearch')&&<div className="home-section-head"><div><h2 id="research-heading">{v.text('researchTitle')}</h2><p>{v.text('researchLede')}</p></div><Link className="text-link" href={v.link('researchLink').href}>{v.link('researchLink').label} <ArrowRight size={16} /></Link></div>}
        {v.flag('showResearch')&&research.length>0&&<div className="card-grid home-research-cards">{research.map(a=><ResearchCard key={a.slug} paper={a}/>)}</div>}
        {v.flag('showProcess')&&<div className="home-research-callout"><div className="home-research-invitation"><ProcessHeading id="research-process-heading">{v.text('processTitle')}</ProcessHeading><p>{v.text('processLede')}</p><div className="home-research-actions"><Link className="btn btn-primary" href={v.link('processPrimary').href}>{v.link('processPrimary').label} <ArrowRight size={16} /></Link><Link className="text-link" href={v.link('processSecondary').href}>{v.link('processSecondary').label}</Link></div></div><ol role="list" aria-labelledby="research-process-heading">{v.rows<{title:string}>('steps').map(({title:step}, i) => <li key={step}><span>{String(i + 1).padStart(2, "0")}</span>{step}</li>)}</ol>{feed.researchStats&&<dl className="home-research-stats"><div><dt>Published research</dt><dd>{feed.researchStats.papers.toLocaleString()}</dd></div>{feed.researchStats.medianDecisionDays!==null&&<div><dt>Median time to final decision</dt><dd>{feed.researchStats.medianDecisionDays} days</dd><small>Across {feed.researchStats.decisionSample} completed manuscripts</small></div>}</dl>}</div>}
      </div></section>}
      <div className="container"><PublicAd slotKey="home_sponsor_carousel"/></div>
      {((v.flag('showMostRead')&&feed.mostRead.length>0)||(v.flag('showVideos')&&!!videos?.items.length))&&<div className="container home-media-grid" data-paired={v.flag('showMostRead')&&feed.mostRead.length>0&&v.flag('showVideos')&&!!videos?.items.length}>
        {v.flag('showMostRead')&&feed.mostRead.length>0&&<section aria-labelledby="most-read-heading"><div className="home-section-head"><h2 id="most-read-heading">{v.text('mostReadTitle')}</h2></div><ol className="home-most-read">{feed.mostRead.slice(0,5).map((a,i)=><li key={a.slug}><span aria-hidden="true">{String(i+1).padStart(2,'0')}</span><div><Kicker article={a} compact/><Headline article={a} size="sm"/></div></li>)}</ol></section>}
        {v.flag('showVideos')&&!!videos?.items.length&&<section aria-labelledby="videos-heading"><div className="home-section-head"><div><h2 id="videos-heading">{v.text('videosTitle')}</h2>{v.text('videosLede')&&<p>{v.text('videosLede')}</p>}</div><Link className="text-link" href={v.link('videosLink').href}>{v.link('videosLink').label}<ArrowRight size={16}/></Link></div><VideoCards items={videos.items.slice(0,4)}/></section>}
      </div>}
      {v.flag('showContribute')&&contributors.length>0&&<HomeSection id="contributors" title="Our contributors"><div className="home-contributors">{contributors.map(person=><Link className="home-contributor" key={person.profileSlug} href={authorHref(person.profileSlug!)}><span className="home-contributor-initials" aria-hidden>{person.name.trim().split(/\s+/).map(word=>word[0]).slice(0,2).join('')}</span><span><strong>{person.name}</strong>{person.institution&&<small>{person.institution}</small>}</span><ArrowRight size={16} aria-hidden/></Link>)}</div></HomeSection>}
      {v.flag('showSocial')&&social.channels.some(c=>c.directory||c.postUrls.length>0)&&<HomeSection id="social" title={v.text('socialTitle')} href={v.link('socialLink').href} linkLabel={v.link('socialLink').label}><SocialFeed channels={social.channels}/></HomeSection>}
      {v.flag('showContribute')&&<section className="home-write on-dark" aria-label="Contribute to PSF"><div className="container home-write-grid"><div><h2>{v.text('writerTitle')}</h2><p>{v.text('writerLede')}</p><Link className="btn btn-light btn-lg" href={v.link('writerLink').href}>{v.link('writerLink').label} <ArrowRight size={16} /></Link></div><div><h2>{v.text('researcherTitle')}</h2><p>{v.text('researcherLede')}</p><Link className="btn btn-white-outline btn-lg" href={v.link('researcherLink').href}>{v.link('researcherLink').label} <ArrowRight size={16} /></Link></div></div></section>}
      <JsonLd data={graph(homeSchema(feed))} />
    </>
  );
}

function HomeSection({ id, title, lede, href, linkLabel, children }: { id: string; title: string; lede?: string; href?: string; linkLabel?: string; children: React.ReactNode }) {
  return <section className="home-section container" aria-labelledby={id + "-heading"}><div className="home-section-head"><div><h2 id={id + "-heading"}>{title}</h2>{lede && <p>{lede}</p>}</div>{href && <Link className="text-link" href={href}>{linkLabel || "View all"} <ArrowRight size={16} strokeWidth={1.5} /></Link>}</div>{children}</section>;
}
