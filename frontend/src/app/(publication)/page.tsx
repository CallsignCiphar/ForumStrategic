import {sitePage,pageMetadata} from '@/lib/page-content';
import {pageValues} from '@/lib/page-values';
import {VideoCards} from "@/components/VideoGallery";
import {SocialFeed} from "@/components/SocialChannels";
import {PublicationDate} from '@/components/PublicationSettings';
import {PublicAd} from "@/components/PublicAd";
import type { ArticleSummary, Topic } from "@psf/contracts";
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
import { contentHref, topicHref } from "@/lib/site";

export const revalidate = 120;
export const generateMetadata=()=>pageMetadata('home');

export default async function HomePage() {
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
      <HomeSection id="latest-coverage" title={v.text('latestTitle')} href={v.link('latestLink').href} linkLabel={v.link('latestLink').label}>
        <div className="home-latest-grid"><div className="home-latest-cards">{latest.map((a) => <ArticleCard key={a.slug} article={a} />)}</div>
          <aside className="home-just-published" aria-labelledby="just-published"><h3 id="just-published">{v.text('recentTitle')}</h3><ol role="list">{justPublished.map((a) => <li key={a.slug}><span>{a.publicationLabel||a.format} · <time dateTime={a.publishedAt}><PublicationDate value={a.publishedAt}/></time></span><Link href={contentHref(a)}>{a.title}</Link></li>)}</ol><Link className="text-link" href={v.link('latestLink').href}>{v.link('latestLink').label} <ArrowRight size={16} /></Link></aside>
        </div>
      </HomeSection>
      {v.flag('showCoverage')&&coverage?.config.settings.homeEnabled!==false&&<CoveragePreview copy={Object.fromEntries(['coverageEyebrow','coverageTitle','coverageLede','coverageAction','coverageHint'].map(k=>[k,v.text(k)]))} initialData={coverage} />}
      {v.flag('showDesks')&&desks.map(({ topic, stories }, i) => <TopicDesk key={topic.slug} topic={topic} stories={stories} reverse={i % 2 === 1&&stories.length>=4} />)}
      {v.flag('showReports')&&reports.length > 0 && <HomeSection id="reports" title={v.text('reportsTitle')} lede={v.text('reportsLede')} href={v.link('reportsLink').href} linkLabel={v.link('reportsLink').label}><nav className="chips home-report-categories" aria-label="Report categories">{feed.reportCategories.map(c=><Link className="chip" key={c.id} href={c.path}>{c.name}</Link>)}</nav><div className="home-reports-grid"><ReportCard article={reports[0]} featured priority={false} headingLevel="h3"/><div className="home-report-list">{reports.slice(1).map(a=><ReportCard key={a.slug} article={a}/>)}</div></div></HomeSection>}
      {v.flag('showResearch')&&<section className="home-research" aria-labelledby="research-heading"><div className="container">
        <div className="home-section-head"><div><h2 id="research-heading">{v.text('researchTitle')}</h2><p>{v.text('researchLede')}</p></div><Link className="text-link" href={v.link('researchLink').href}>{v.link('researchLink').label} <ArrowRight size={16} /></Link></div>
        {research.length>0&&<div className="card-grid home-research-cards">{research.map(a=><ResearchCard key={a.slug} paper={a}/>)}</div>}
      </div></section>}
      <div className="container"><PublicAd slotKey="home_sponsor_carousel"/></div>
      {v.flag('showProcess')&&<section className="home-process" aria-labelledby="research-process-heading"><div className="container home-research-callout"><div><h3 id="research-process-heading">{v.text('processTitle')}</h3><p>{v.text('processLede')}</p></div><ol role="list">{v.rows<{title:string}>('steps').map(({title:step}, i) => <li key={step}><span>{String(i + 1).padStart(2, "0")}</span>{step}</li>)}</ol>{feed.researchStats&&<dl className="home-research-stats"><div><dt>Published research</dt><dd>{feed.researchStats.papers.toLocaleString()}</dd></div>{feed.researchStats.medianDecisionDays!==null&&<div><dt>Median time to final decision</dt><dd>{feed.researchStats.medianDecisionDays} days</dd><small>Across {feed.researchStats.decisionSample} completed manuscripts</small></div>}</dl>}<div className="home-research-actions"><Link className="btn btn-primary" href={v.link('processPrimary').href}>{v.link('processPrimary').label} <ArrowRight size={16} /></Link><Link className="text-link" href={v.link('processSecondary').href}>{v.link('processSecondary').label}</Link></div>
      </div></section>}
      {v.flag('showMostRead')&&feed.mostRead.length>0&&<HomeSection id="most-read" title={v.text('mostReadTitle')}><ol className="home-most-read">{feed.mostRead.slice(0,5).map((a,i)=><li key={a.slug}><span aria-hidden="true">{String(i+1).padStart(2,'0')}</span><div><Kicker article={a} compact/><Headline article={a} size="sm"/></div></li>)}</ol></HomeSection>}
      {v.flag('showVideos')&&!!videos?.items.length&&<HomeSection id="videos" title={v.text('videosTitle')} lede={v.text('videosLede')} href={v.link('videosLink').href} linkLabel={v.link('videosLink').label}><VideoCards items={videos.items.slice(0,4)}/></HomeSection>}
      {v.flag('showSocial')&&social.channels.some(c=>c.directory||c.postUrls.length>0)&&<HomeSection id="social" title={v.text('socialTitle')} href={v.link('socialLink').href} linkLabel={v.link('socialLink').label}><SocialFeed channels={social.channels}/></HomeSection>}
      {v.flag('showContribute')&&<section className="home-write on-dark" aria-label="Contribute to PSF"><div className="container home-write-grid"><div><h2>{v.text('writerTitle')}</h2><p>{v.text('writerLede')}</p><Link className="btn btn-light btn-lg" href={v.link('writerLink').href}>{v.link('writerLink').label} <ArrowRight size={16} /></Link></div><div><h2>{v.text('researcherTitle')}</h2><p>{v.text('researcherLede')}</p><Link className="btn btn-white-outline btn-lg" href={v.link('researcherLink').href}>{v.link('researcherLink').label} <ArrowRight size={16} /></Link></div></div></section>}
      <JsonLd data={graph(homeSchema(feed))} />
    </>
  );
}

function HomeSection({ id, title, lede, href, linkLabel, children }: { id: string; title: string; lede?: string; href?: string; linkLabel?: string; children: React.ReactNode }) {
  return <section className="home-section container" aria-labelledby={id + "-heading"}><div className="home-section-head"><div><h2 id={id + "-heading"}>{title}</h2>{lede && <p>{lede}</p>}</div>{href && <Link className="text-link" href={href}>{linkLabel || "View all"} <ArrowRight size={16} strokeWidth={1.5} /></Link>}</div>{children}</section>;
}

function CompactStory({ article }: { article: ArticleSummary }) {
  return <article className="home-compact-story"><StoryImage article={article} sizes="(max-width: 767px) 112px, 160px" ratio="3x2" /><div><Kicker article={article} compact /><Headline article={article} size="sm" /><Byline article={article} short readTime={false} /></div></article>;
}

function TopicDesk({ topic, stories, reverse }: { topic: Topic; stories: ArticleSummary[]; reverse: boolean }) {
  return <HomeSection id={"desk-" + topic.slug} title={topic.name} lede={topic.description} href={topicHref(topic.slug)} linkLabel={"All " + topic.name}>
    <ul role="list" className="chips home-desk-chips">{topic.subtopics.map((s) => <li key={s.slug}><Link className="chip" href={topicHref(topic.slug, s.slug)}>{s.name}</Link></li>)}</ul>
    {reverse?<div className="home-desk-alternate"><div className="home-desk-feature"><ArticleCard article={stories[0]} sizes="(max-width: 767px) 100vw, 820px"/><div className="home-desk-pair">{stories.slice(1,3).map(a=><ArticleCard key={a.slug} article={a}/>)}</div></div><ol className="home-desk-ruled">{stories.slice(3,8).map(a=><li key={a.slug}><Kicker article={a} compact/><Headline article={a} size="sm"/><Byline article={a} short readTime={false}/></li>)}</ol></div>:<div className="home-desk-grid"><ArticleCard article={stories[0]} sizes="(max-width: 767px) 100vw, 620px"/><div className="home-desk-list">{stories.slice(1,5).map(a=><CompactStory key={a.slug} article={a}/>)}</div></div>}
  </HomeSection>;
}
