import {isCurrentAuthoring} from "../../../shared/authoring-rules";
import {hasDuplicateLeadingCover} from '@/lib/reader-media';
import {AuthorAvatar} from './AuthorAvatar';
import {ArticleContents} from './ArticleContents';
import {citedSourceIds} from "./PublicationSources";
import {PublicationDate} from '@/components/PublicationSettings';
import {PublicationDownload,ReportCover} from "./ArticleMedia";
import {ArticleAd} from "./ArticleAd";
import { ArticleBlocks, isArticleHeading as isHeading } from "@/components/ArticleBlocks";
import { ReadingProgress } from "@/components/ReadingProgress";
import type { ArticleDetail } from "@psf/contracts";
import {StaticImage as Image} from "./StaticImage";
import Link from "next/link";
import { PublicationIntro,PublicationEnd } from "@/components/PublicationDetails";
import { ReportButton } from "@/components/ReportButton";
import { ShareMenu, ShareRail } from "@/components/ShareMenu";
import { ArrowRight, InfoIcon } from "@/components/Icons";
import { JsonLd } from "@/components/JsonLd";
import { ArticleCard, Breadcrumbs, type Crumb } from "@/components/PageParts";
import { api } from "@/lib/api";
import {Cover,Pill,SectionHeader,btn} from "./ui";
import {BadgeCheck,Bookmark,CalendarDays,Clock,Download,Eye,FileText,Layers,MapPin} from 'lucide-react';
import {ArticleRow} from "./cards";
import { wasUpdated } from "@/lib/format";
import { articleSchema, breadcrumbSchema, graph } from "@/lib/schema";
import { articleHref, authorHref, siteUrl, topicHref } from "@/lib/site";


const slugId = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export async function ArticleReader({ article: a, canonicalPath, publicationKind = "article", label, extraTools, bodyIntro,preview=false,previewPublished=false,headingLevel=1 }: { article: ArticleDetail; canonicalPath?: string; publicationKind?: "article" | "research" | "report"; label?: string; extraTools?: React.ReactNode; bodyIntro?: React.ReactNode;preview?:boolean;previewPublished?:boolean;headingLevel?:1|2 }) {
  const TitleHeading=headingLevel===2?"h2":"h1";
  const authors = a.publication?.authors.length ? a.publication.authors : [{name:a.author.name,profileSlug:a.author.slug}];
  const [mostRead,more, authorFeed, profiles] = await Promise.all([preview?{items:[]}:api.mostRead().catch(()=>null),
    preview?[]:api.related(a.slug).then(r=>r.items).catch(()=>[]),
    authors[0].profileSlug ? api.articles({author:authors[0].profileSlug,pageSize:8}).catch(()=>null) : null,
    Promise.all(authors.map(author=>author.profileSlug?api.author(author.profileSlug).catch(()=>null):null)),
  ]);
  const authorMore = authorFeed?.items.filter(item=>!item.retraction&&item.slug!==a.slug&&!more.some(related=>related.slug===item.slug)).slice(0,3)||[];
  const correction=a.corrections?.filter(note=>note.kind==="correction").at(-1);
  const correctionNotice=correction&&<section className="reader-correction-notice" aria-label="Correction notice"><p><strong>Correction, <time dateTime={correction.at}><PublicationDate value={correction.at}/></time>:</strong> {correction.text}</p><a href="#corrections">Read the correction record</a></section>;
  const ranked=mostRead?.items.filter(item=>item.slug!==a.slug).slice(0,4)||[];
  const mostReadSection=!preview&&(ranked.length>0||publicationKind==='article')&&<section className="reader-ranking card p-5 sm:p-6">
    <h2 className="flex items-center gap-2 font-semibold text-[17px]"><Bookmark className="size-4 text-brand-600" aria-hidden/>Most read this week</h2>
    {ranked.length>0?<ol className="mt-5 space-y-6" role="list">{ranked.map((item,index)=><li key={item.slug}><ArticleRow a={item} index={index+1} headingLevel="h3"/></li>)}</ol>:<p className="mt-3 text-sm text-ink-600">{mostRead?'Rankings appear once we have readership data for the week.':'Rankings are temporarily unavailable.'} <Link href="/latest" className="text-link">Browse the latest articles</Link>.</p>}
  </section>;
  const portraitFallback=a.publication?.kind==='report'&&!a.heroImage,cover=(a.publication?.kind==='report'?a.heroImage:null)||a.coverImage||a.image,pdf=a.publication?.files.find(f=>['report','research_manuscript','research_publisher_pdf'].includes(f.purpose)),pdfUrl=pdf?.url||a.pdfUrl,generatedPdfUrl=!preview&&publicationKind!=='research'&&!a.retraction?'/api/v1/articles/'+a.slug+'/pdf':null;
  const url = siteUrl(canonicalPath || articleHref(a.slug));
  const sub = a.topic.subtopic;
  const crumbs: Crumb[] = [
    { name: "Home", href: "/" },
    ...(publicationKind === "article" ? [{ name: a.topic.name, href: topicHref(a.topic.slug) }, ...(sub ? [{ name: sub.name, href: topicHref(a.topic.slug, sub.slug) }] : [])] : [{name:publicationKind === "report" ? "Reports" : "Research", href:publicationKind === "report" ? "/reports" : "/research"}]),
    { name: a.title, href: canonicalPath || articleHref(a.slug) },
  ];
  const record=a.publication;
  const introContents=[...(bodyIntro?[{id:'publication-intro',text:publicationKind==='report'?(isCurrentAuthoring(record)?'Summary':'Executive summary'):'Abstract'}]:[]),...(publicationKind==='research'&&a.tags.length?[{id:'publication-keywords',text:'Keywords'}]:[]),...(record&&record.kind!=='article'?[{id:'publication-authors',text:'Authors'}]:[]),...(record?.takeaways.length?[{id:'publication-takeaways',text:record.kind==='report'&&!isCurrentAuthoring(record)?'Key findings':'Key takeaways'}]:[])];
  const endContents=[...(record?.kind==='report'&&[record.eventDate,record.eventCity,record.venue,record.partners].some(Boolean)?[{id:'publication-event',text:'Event details'}]:[]),...(record?.references.length?[{id:'references',text:'Sources and references'}]:[]),...(record?.files.some(file=>file.purpose==='research_supplement'&&file.url)?[{id:'publication-supplements',text:'Supplementary materials'}]:[]),...(record&&[record.funding,record.conflicts,record.ethics,record.dataAvailability].some(Boolean)?[{id:'publication-statements',text:'Research statements'}]:[]),...(record&&[record.publisher,record.issn,record.volume,record.issue,record.pages,record.doi].some(Boolean)?[{id:'publication-identifiers',text:'Publication details'}]:[]),...(record?.kind==='research'&&record.reviewerCount>0?[{id:'publication-peer-review',text:'Peer review statement'}]:[]),...(record?.licence?[{id:'publication-licence',text:'Licence'}]:[]),...(a.corrections?.length?[{id:'corrections',text:'Corrections and updates'}]:[]),{id:'publication-about-author',text:authors.length>1?'About the authors':'About the author'}];
  const summaryCharacters=Array.from(a.summary),shortSummary=publicationKind==='research'&&summaryCharacters.length>220?summaryCharacters.slice(0,220).join('').replace(/\s+\S*$/,'').trimEnd()+'…':a.summary;
  const legacyHeadings=a.provenance.source==="pakstrategic-archive";
  const headingIds = new Map<number, string>();
  const usedHeadingIds = new Set<string>([...introContents,...endContents].map(section=>section.id));
  const headings = a.blocks.flatMap((b, i) => {
    if (b.type !== "heading" && !(legacyHeadings&&isHeading(b))) return [];
    if (!("text" in b)) return [];
    const base = slugId(b.text) || "section";
    let id = base, suffix = 2;
    while (usedHeadingIds.has(id)) id = `${base}-${suffix++}`;
    usedHeadingIds.add(id);
    headingIds.set(i, id);
    return [{ id, text: b.text.replace(/:\s*$/, "") }];
  });
  const contents=[...introContents,...headings,...endContents];
  const tocTitle=publicationKind === "article" ? "In this article" : "Contents";
  const baseLevel = Math.min(...a.blocks.filter((b) => b.type === "heading").map((b) => b.type === "heading" ? b.level : 2), 4);
  const firstParagraph = a.blocks.findIndex((b) => b.type === "paragraph" && !(legacyHeadings&&isHeading(b)));
  const publicationTime=<time dateTime={preview&&!previewPublished?undefined:a.publishedAt}>{preview&&!previewPublished?'Publication date assigned on publication':<PublicationDate value={a.publishedAt} withTime={publicationKind!=='article'}/>}</time>;
  const modificationTime=wasUpdated(a.publishedAt,a.modifiedAt)&&<time dateTime={a.modifiedAt}><PublicationDate value={a.modifiedAt}/></time>;
  const readingTime=`${a.readingMinutes} min read`;
  const downloadReport=(dark:boolean)=>pdfUrl&&<PublicationDownload className={btn(dark?'light':'primary','lg','rounded-full '+(dark?'w-full':''))} url={pdfUrl} path={new URL(url).pathname}>
   <Download className="size-4" aria-hidden/>Download PDF{dark&&pdf?` · ${pdf.bytes>=1048576?(pdf.bytes/1048576).toFixed(1)+' MB':Math.ceil(pdf.bytes/1024)+' KB'}`:''}
  </PublicationDownload>;

  const reportHeader=publicationKind==='report'&&<header className="sm:container-site sm:pt-5">
   <div className="relative overflow-hidden sm:rounded-[32px] bg-brand-900 text-white">
    {cover&&!portraitFallback?<Image src={cover.url} unoptimized={cover.url.startsWith('/api/v1/me/media/')} alt={cover.alt||''} fill priority sizes="100vw" className="object-cover"/>:<Cover seed={a.slug.length+40} kind="radar" dark className="absolute inset-0"/>}
    <div className="absolute inset-0 bg-linear-to-r from-brand-950/95 via-brand-950/80 to-brand-950/50" aria-hidden/>
    <div className="relative px-5 sm:px-10 py-10 sm:py-14 grid lg:grid-cols-12 gap-8 items-end">
     <div className="lg:col-span-8 min-w-0">
      <Breadcrumbs items={[...crumbs.slice(0,-1),...(record?.category?[{name:record.category.name,href:'/reports/category/'+record.category.slug}]:[])]} dark ancestors/>
      <Pill tone="dark" className="mt-6">{record?.category?.name||a.sectionCategory?.name||label||a.format}</Pill>
      <TitleHeading className={preview?'article-title intro-solid':'mt-3 font-serif text-[32px] sm:text-[48px] leading-[1.08] font-semibold tracking-[-0.02em] text-balance [overflow-wrap:anywhere]'}>{a.title}</TitleHeading>
      {a.summary&&<p className="mt-4 text-lg text-white/80 max-w-2xl">{a.summary}</p>}
      <div className="report-meta-strip text-sm text-white/80" aria-label="Publication details">
       <span className="inline-flex items-center gap-1.5"><CalendarDays className="size-4" aria-hidden/>{publicationTime}</span>
       {pdf?.pageCount&&<span className="inline-flex items-center gap-1.5"><FileText className="size-4" aria-hidden/>{pdf.pageCount} {pdf.pageCount===1?'page':'pages'}</span>}
       <span className="inline-flex items-start gap-1.5"><Layers className="size-4 shrink-0" aria-hidden/><span>{authors.map((author,i)=><span key={i}>{i>0&&', '}{author.profileSlug?<Link href={authorHref(author.profileSlug)} rel="author" className="hover:underline">{author.name}</Link>:author.name}</span>)}</span></span>
       {record?.reportNumber&&<span>{record.reportNumber}</span>}
       <span className="inline-flex items-center gap-1.5"><Clock className="size-4" aria-hidden/>{readingTime}</span>
       {modificationTime&&<span>Updated {modificationTime}</span>}
      </div>
     </div>
     {pdfUrl&&<div className="lg:col-span-4">{downloadReport(true)}</div>}
    </div>
   </div>
  </header>;

  const paperFacts:Array<[string,React.ReactNode]>=[
    ['Received',record?.receivedAt&&<PublicationDate value={record.receivedAt}/>],
    ['Accepted',record?.acceptedAt&&<PublicationDate value={record.acceptedAt}/>],
    ['Published',publicationTime],['Updated',modificationTime],['Reference',record?.doi||record?.reportNumber],
    ['Volume and issue',[record?.volume,record?.issue].filter(Boolean).join(' · ')],
    ['Length',pdf?.pageCount?`${pdf.pageCount} ${pdf.pageCount===1?'page':'pages'}`:record?.pages],['Reading time',readingTime],
  ];
  const paperHeader=<header className="container-site pt-6 sm:pt-10">
   <Breadcrumbs items={[...crumbs.slice(0,-1),...(record?.category?[{name:record.category.name,href:'/research/category/'+record.category.slug}]:[])]} ancestors/>
   {a.retraction&&<section className="retraction-notice mt-6" aria-labelledby="retraction-title" id="retraction"><h2 id="retraction-title">This paper has been retracted</h2><p><time dateTime={a.retraction.at}><PublicationDate value={a.retraction.at}/></time></p><p className="preserve-lines">{a.retraction.text}</p><p>The paper remains available as part of the scholarly record. Its downloadable PDF is marked RETRACTED.</p></section>}
   <div className="mt-6 grid lg:grid-cols-12 gap-8">
    <div className="lg:col-span-8 min-w-0">
     <div className="flex items-center gap-2 flex-wrap">{(record?.reviewerCount||0)>0&&<Pill><BadgeCheck className="size-3.5" aria-hidden/>Peer-reviewed</Pill>}<Pill tone="neutral">{label||a.format}</Pill>{record?.category&&<Link className="eyebrow text-ink-500" href={'/research/category/'+record.category.slug}>{record.category.name}</Link>}</div>
     <TitleHeading className={preview?'article-title intro-solid':'mt-4 font-serif text-[30px] sm:text-[44px] leading-[1.1] font-semibold tracking-[-0.015em] text-balance [overflow-wrap:anywhere] '+(a.retraction?'text-ink-500':'')}>{a.title}</TitleHeading>
     {shortSummary&&!bodyIntro&&<p className="mt-4 leading-relaxed text-ink-600">{shortSummary}</p>}
     <ul className="mt-6 flex flex-wrap gap-3" role="list" aria-label="Authors">{authors.map((author,i)=>{
       const institution=('institution' in author?author.institution:undefined)||profiles[i]?.affiliation;
       return <li key={i} className="paper-author-card flex min-w-0 items-center gap-3 rounded-2xl bg-white shadow-soft pl-2 pr-4 py-2"><AuthorAvatar name={author.name} src={profiles[i]?.photo?.url}/><span className="min-w-0"><span className="block font-semibold text-sm">{author.profileSlug?<Link href={authorHref(author.profileSlug)} rel="author" className="hover:text-brand-700">{author.name}</Link>:author.name}</span>{institution&&<span className="block text-xs text-ink-500">{institution}</span>}</span></li>;
     })}</ul>
    </div>
    <aside className="lg:col-span-4 card p-5" aria-label="Publication record">
     <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">{paperFacts.filter(([,value])=>!!value).map(([label,value])=><div key={label}><dt className="text-ink-500 text-[13px]">{label}</dt><dd className="mt-0.5 font-semibold text-ink-900 [overflow-wrap:anywhere]">{value}</dd></div>)}</dl>
     {pdfUrl&&<div className="mt-5"><PublicationDownload className={btn('primary','md','w-full rounded-full')} url={pdfUrl} path={new URL(url).pathname}><Download className="size-4" aria-hidden/>{a.retraction?'Download retracted PDF':'Download PDF'}</PublicationDownload></div>}
     {extraTools&&<div className="mt-3">{extraTools}</div>}
    </aside>
   </div>
   <div className="mt-6 pb-6 border-b border-line"><ShareRail url={url} title={a.title} inline disabled={preview}/></div>
  </header>;

  const header = <header className="article-head">
    <Breadcrumbs items={crumbs.slice(0,-1)} ancestors/>
    {correctionNotice}
    <p className="kicker intro"><span className="format">{label||a.format}</span><Link href={topicHref(a.topic.slug,sub?.slug)}>{sub?`${a.topic.name} · ${sub.name}`:a.topic.name}</Link></p>
    <TitleHeading className="article-title intro-solid">{a.title}</TitleHeading>
    {!legacyHeadings&&shortSummary&&<p className="article-dek intro">{shortSummary}</p>}
    <div className="article-meta intro">
     <div className="author-chip">
      <AuthorAvatar name={authors[0].name} src={profiles[0]?.photo?.url}/>
      <span className="publication-byline">{authors.map((author,i)=>{
       const profile=profiles[i],title=profile?.title,expert=profile?.badges.includes("PSF Expert");
       return <span className="reader-byline-person" key={author.profileSlug||author.name+'-'+i}>
        <span>{author.profileSlug?<Link href={authorHref(author.profileSlug)} rel="author">{author.name}</Link>:author.name}</span>
        {(title||expert)&&<span className="author-sub">{title}{title&&expert?' · ':null}{expert&&<span className="reader-author-badge">PSF Expert</span>}</span>}
       </span>;
      })}</span>
     </div>
     <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink-600">
      {!legacyHeadings&&publicationTime}<span className="inline-flex items-center gap-1"><Clock className="size-4" aria-hidden/>{readingTime}</span>
      {!preview&&typeof a.readCount==='number'&&<span className="inline-flex items-center gap-1"><Eye className="size-4" aria-hidden/>{a.readCount.toLocaleString('en-GB')} {a.readCount===1?'read':'reads'}</span>}
      {a.locations?.length===1&&<span className="inline-flex items-center gap-1"><MapPin className="size-4" aria-hidden/>{a.locations[0].name}</span>}
      {!legacyHeadings&&modificationTime&&<span>Updated {modificationTime}</span>}
     </div>
     <div className="article-tools">{generatedPdfUrl&&(publicationKind==='article'||!pdfUrl)?<PublicationDownload url={generatedPdfUrl} path={new URL(url).pathname}>Download PDF</PublicationDownload>:!legacyHeadings&&pdfUrl&&<PublicationDownload url={pdfUrl} path={new URL(url).pathname}>Download PDF</PublicationDownload>}{extraTools}<span className="article-share-menu"><ShareMenu url={url} title={a.title} disabled={preview}/></span></div>
    </div>
    <div className="article-inline-sharing"><ShareRail url={url} title={a.title} disabled={preview} inline/></div>
  </header>;

  const locations=!!a.locations?.length&&<nav className="article-locations" aria-label="Places covered"><ul className="chips" role="list">{a.locations.map(location=><li key={location.id}><Link className="chip" href={'/global-watch?'+new URLSearchParams({range:'all',loc:location.id,...location.countryCode?{country:location.countryCode}:{}})}>{location.name===location.countryName?location.name:location.name+', '+location.countryName}</Link></li>)}</ul></nav>;

  const hero = (
(publicationKind!=="research"||!!a.coverImage)&&<figure className={"article-hero"+(portraitFallback?' article-report-hero':'')}>
        {portraitFallback?<div className="article-report-cover"><ReportCover cover={cover} title={a.title} number={a.publication?.reportNumber} year={new Date(a.publishedAt).getUTCFullYear()} priority/></div>:cover ? <div className="article-hero-media"><Image src={cover.url} unoptimized={cover.url.startsWith("/api/v1/me/media/")} alt={cover.alt || ""} width={cover.width} height={cover.height} priority sizes={publicationKind==='article'?"(max-width: 767px) calc(100vw - 32px), (max-width: 1279px) calc(100vw - 64px), 1216px":"(max-width: 1023px) 100vw, 850px"}/></div> : publicationKind==='article'?<Cover seed={a.slug.length+40} dark kind="contour" className="aspect-[16/9] sm:aspect-[21/9] rounded-[28px]"/>:<div className="article-no-image" aria-hidden="true"><span>{label || a.format} · {a.topic.name}</span><strong>{a.topic.name.slice(0,1)}</strong><i/></div>}
        {cover && (cover.caption || cover.credit) && <figcaption>{cover.caption}{cover.caption && cover.credit ? " · " : ""}{cover.credit && <span className="credit-text">Image: {cover.credit}</span>}</figcaption>}
      </figure>
  );

  const body = (
        <div className="article-main" id={!preview&&publicationKind==='article'?'article-reading-content':undefined}>
          {contents.length > 1 && <ArticleContents headings={contents} title={tocTitle} mobile/>}
          {bodyIntro&&<div id="publication-intro" tabIndex={-1}>{bodyIntro}</div>}
          {publicationKind==='research'&&a.tags.length>0&&<section id="publication-keywords" tabIndex={-1} className="research-keywords"><h2>Keywords</h2><ul role="list" className="chips">{a.tags.map(tag=><li key={tag}><Link className="chip" href={'/search?tag='+encodeURIComponent(tag)}>{tag}</Link></li>)}</ul></section>}
          {a.publication&&<PublicationIntro record={a.publication}/>}
          {a.status === "full" ? (
            <div className="prose">
              <ArticleBlocks omitLeadingImage={publicationKind==='article'&&a.provenance.source==='pakstrategic-archive'&&hasDuplicateLeadingCover(a.blocks,cover)} numberedFigures={publicationKind!=="article"} legacyHeadings={legacyHeadings} afterFourthParagraph={!preview&&publicationKind!=="research"?<ArticleAd key={a.slug} slotKey="article_inline" topic={a.topic.slug} subtopic={sub?.slug}/>:undefined} blocks={a.blocks} headingIds={headingIds} baseLevel={baseLevel} firstParagraph={firstParagraph}/>
            </div>
          ) : (
            <div className="restoring">
              <InfoIcon size={22} />
              <div>
                <h2>Article unavailable</h2>
                <p>
                  The full article is temporarily unavailable. <Link href="/latest">Browse the latest articles</Link> in the meantime.
                </p>
              </div>
            </div>
          )}

          {a.publication&&<PublicationEnd record={a.publication} cited={citedSourceIds(a.blocks)}/>}
          {!!a.corrections?.length && (
            <section className="corrections" aria-labelledby="corr-h" id="corrections">
              <h2 id="corr-h">Corrections and updates</h2>
              <ol role="list">
                {a.corrections.map((c, i) => (
                  <li key={i}>
                    <span className={`corr-kind k-${c.kind}`}>{c.kind[0].toUpperCase() + c.kind.slice(1)}</span>
                    <time dateTime={c.at}><PublicationDate value={c.at}/></time>
                    <p>{c.text}</p>
                  </li>
                ))}
              </ol>
              <p className="corr-policy">How we handle errors: <Link href="/corrections">Corrections policy</Link>.</p>
            </section>
          )}

          {!legacyHeadings&&publicationKind!=="research"&&a.tags.length>0&&<nav className="article-tags" aria-label="Article tags"><ul role="list" className="chips">{a.tags.map(tag=><li key={tag}><Link className="chip" href={"/search?tag="+encodeURIComponent(tag)}>{tag}</Link></li>)}</ul></nav>}

          <section className="provenance" aria-label={publicationKind==="report"?"About this report":publicationKind==="research"?"About this paper":"About this article"}>
            <ReportButton slug={a.slug} withPrompt={publicationKind==="article"} family={a.publication?.kind==="research"?"research":a.publication?.kind==="report"||a.publicationKind!=="article"&&a.format==="Report"?"reports":"articles"} />
          </section>

          <section id="publication-about-author" tabIndex={-1} className="reader-author-cards" aria-label={authors.length>1?"About the authors":"About the author"}>
            {authors.map((author,i)=>{const profile=profiles[i],institution=profile?.affiliation||('institution' in author?author.institution:undefined);return <div className="author-box" key={author.profileSlug||author.name+'-'+i}><AuthorAvatar name={author.name} src={profile?.photo?.url} large/><div className="reader-author-copy"><p className="author-box-label">Written by</p><h2 className="author-box-name">{author.profileSlug?<Link href={authorHref(author.profileSlug)}>{author.name}</Link>:author.name}</h2>{profile?.badges.includes('PSF Expert')&&<span className="reader-author-badge">PSF Expert</span>}{(profile?.title||institution)&&<p className="reader-author-role">{[profile?.title,institution].filter(Boolean).join(' · ')}</p>}{profile?.bio&&<p className="reader-author-bio">{profile.bio}</p>}{author.profileSlug&&<Link href={authorHref(author.profileSlug)} className="arrow-link author-box-link">More from {author.name} <ArrowRight size={14}/></Link>}{profile?.photo?.credit&&<p className="reader-author-photo-credit">Photo: {profile.photo.credit}</p>}</div></div>;})}
          </section>
        </div>
  );

  const related = (
<>
      {more.length > 0 && (
        <section className="article-related" aria-labelledby="related-h" data-reveal>
            {publicationKind==="article"?<SectionHeader headingId="related-h" eyebrow="Keep reading" title="Related coverage" href={topicHref(a.topic.slug)} linkLabel={`More ${a.topic.name}`}/>:<header className="article-related-head">
              <div className="sec-heading"><h2 id="related-h" className="sec-title">Related coverage</h2></div>
              <Link href={topicHref(a.topic.slug)} className="sec-link arrow-link">More {a.topic.name} <ArrowRight /></Link>
            </header>}
            <div className="card-grid">
              {more.map((m) => (
                <div key={m.slug} data-reveal-item>
                  <ArticleCard article={m} />
                </div>
              ))}
            </div>
        </section>
      )}

      {authorMore.length>0&&authors[0].profileSlug&&<section className="article-related article-author-section" aria-labelledby="author-more-h">
        {publicationKind==="article"?<>
          <SectionHeader headingId="author-more-h" title={`More from ${authors[0].name}`} href={authorHref(authors[0].profileSlug)} linkLabel="View all work"/>
          <div className="article-author-more">{authorMore.map(item=><ArticleRow key={item.slug} a={item} headingLevel="h3" withDate/>)}</div>
        </>:<>
          <header className="article-related-head"><h2 id="author-more-h" className="sec-title">More from {authors[0].name}</h2><Link href={authorHref(authors[0].profileSlug)} className="sec-link arrow-link">View all work <ArrowRight/></Link></header>
          <div className="card-grid">{authorMore.map(item=><ArticleCard key={item.slug} article={item}/>)}</div>
        </>}
      </section>}
      </>
  );

  const rail = (
        <aside className="article-rail" aria-label={publicationKind==="report"?"Report details":publicationKind==="research"?"Paper details":"Article details"}>
          {publicationKind==="article"&&mostReadSection}
          {publicationKind!=="article"&&<dl className="rail-facts">
            <div><dt>Section</dt><dd><Link href={topicHref(a.topic.slug, sub?.slug)}>{sub?.name ?? a.topic.name}</Link></dd></div>
            <div><dt>Format</dt><dd>{label||a.format}</dd></div>
            <div><dt>Published</dt><dd>{preview&&!previewPublished?"Not yet published":<PublicationDate value={a.publishedAt}/>}</dd></div>
            <div><dt>Length</dt><dd>{publicationKind==='report'&&a.wordCount===0&&pdf?.pageCount?<>{pdf.pageCount} {pdf.pageCount===1?'page':'pages'}</>:<>{a.wordCount.toLocaleString("en-GB")} words</>}</dd></div>
          </dl>}
          {contents.length > 1 && <ArticleContents headings={contents} title={tocTitle}/>}
          {publicationKind!=="article"&&mostReadSection}
          {!preview&&publicationKind!=="research"&&<ArticleAd key={a.slug} slotKey="article_sidebar" display="wide" topic={a.topic.slug} subtopic={sub?.slug}/>}
        </aside>
  );

  const shareRail = (
    <aside className="article-share-rail" aria-label="Share this publication"><ShareRail url={url} title={a.title} disabled={preview}/></aside>
  );

  if(publicationKind==='report')return <article className="article article-kind-report">
   {reportHeader}
   <div className="container-site mt-6 flex flex-wrap items-center justify-between gap-4"><ShareRail url={url} title={a.title} disabled={preview} inline/>{extraTools}</div>
   <div className="container-site mt-10 grid lg:grid-cols-12 gap-8 lg:gap-12">
    <div className="report-reader-aside lg:col-span-3 min-w-0">{rail}</div>
    <div className="report-reader-body lg:col-span-9 min-w-0">
     {correctionNotice}{locations}
     {portraitFallback&&cover?<details className="card mb-6 p-5"><summary className="cursor-pointer font-semibold">Report cover</summary>{hero}</details>:cover&&(cover.caption||cover.credit)&&<p className="mb-6 text-sm text-ink-500">{[cover.caption,cover.credit&&`Image: ${cover.credit}`].filter(Boolean).join(' · ')}</p>}
     {body}
     {pdfUrl&&<div className="card mt-10 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6"><span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-mint-100 text-brand-800"><FileText className="size-6" aria-hidden/></span><div className="flex-1"><p className="font-semibold">Read the full report</p>{pdf?.pageCount&&<p className="text-sm text-ink-600">{pdf.pageCount} {pdf.pageCount===1?'page':'pages'}</p>}</div>{downloadReport(false)}</div>}
    </div>
   </div>
   <div className="container-site">{related}</div>
   {!preview&&<JsonLd data={graph(articleSchema(a,canonicalPath),breadcrumbSchema(crumbs))}/>}
  </article>;

  if(publicationKind==='research')return <article className="article article-kind-research">
   {paperHeader}
   <div className="container-site mt-10 grid lg:grid-cols-12 gap-8 lg:gap-12">
    <div className="report-reader-aside lg:col-span-3 min-w-0">{rail}</div>
    <div className="report-reader-body lg:col-span-9 min-w-0">{correctionNotice}{locations}{hero}{body}</div>
   </div>
   <div className="container-site">{related}</div>
   {!preview&&<JsonLd data={graph(articleSchema(a,canonicalPath),breadcrumbSchema(crumbs))}/>}
  </article>;

  return <article className="article article-kind-article">
   {!preview&&a.status==='full'&&<ReadingProgress target="article-reading-content"/>}
   <div className="container article-layout article-with-ad-slots">
    {header}{locations}{hero}
    <div className="article-body-layout">{shareRail}{body}{rail}</div>
    {related}
   </div>
   {!preview&&<JsonLd data={graph(articleSchema(a,canonicalPath),breadcrumbSchema(crumbs))}/>}
  </article>;
}
