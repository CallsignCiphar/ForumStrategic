import {isCurrentAuthoring} from "../../../shared/authoring-rules";
import {hasDuplicateLeadingCover} from '@/lib/reader-media';
import {AuthorAvatar} from './AuthorAvatar';
import {ArticleContents} from './ArticleContents';
import {ReportCover} from './ReportCover';
import {citedSourceIds} from "./PublicationSources";
import {PublicationDate} from '@/components/PublicationSettings';
import {PublicationDownload} from "./PublicationDownload";
import {PublicAd} from "./PublicAd";
import { ArticleBlocks, isArticleHeading as isHeading } from "@/components/ArticleBlocks";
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
import {SectionHeader} from "./ui";
import {ArticleRow} from "./cards";
import { wasUpdated } from "@/lib/format";
import { articleSchema, breadcrumbSchema, graph } from "@/lib/schema";
import { contentHref, articleHref, authorHref, siteUrl, topicHref } from "@/lib/site";


const slugId = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export async function ArticleReader({ article: a, canonicalPath, publicationKind = "article", label, extraTools, bodyIntro,preview=false,previewPublished=false,headingLevel=1 }: { article: ArticleDetail; canonicalPath?: string; publicationKind?: "article" | "research" | "report"; label?: string; extraTools?: React.ReactNode; bodyIntro?: React.ReactNode;preview?:boolean;previewPublished?:boolean;headingLevel?:1|2 }) {
  const TitleHeading=headingLevel===2?"h2":"h1";
  const authors = a.publication?.authors.length ? a.publication.authors : [{name:a.author.name,profileSlug:a.author.slug}];
  const [mostRead,more, authorFeed, profiles] = await Promise.all([api.mostRead().catch(()=>({items:[]})),
    preview?[]:api.related(a.slug).then(r=>r.items).catch(()=>[]),
    authors[0].profileSlug ? api.articles({author:authors[0].profileSlug,pageSize:8}).catch(()=>null) : null,
    Promise.all(authors.map(author=>author.profileSlug?api.author(author.profileSlug).catch(()=>null):null)),
  ]);
  const authorMore = authorFeed?.items.filter(item=>!item.retraction&&item.slug!==a.slug&&!more.some(related=>related.slug===item.slug)).slice(0,3)||[];
  const correction=a.corrections?.filter(note=>note.kind==="correction").at(-1);
  const correctionNotice=correction&&<section className="reader-correction-notice" aria-label="Correction notice"><p><strong>Correction, <time dateTime={correction.at}><PublicationDate value={correction.at}/></time>:</strong> {correction.text}</p><a href="#corrections">Read the correction record</a></section>;
  const mostReadSection=mostRead.items.some(item=>item.slug!==a.slug)&&<section className="reader-most-read"><h2>Most read this week</h2><ol>{mostRead.items.filter(item=>item.slug!==a.slug).slice(0,5).map(item=><li key={item.slug}><Link href={contentHref(item)}>{item.title}</Link></li>)}</ol></section>;
  const portraitFallback=a.publication?.kind==='report'&&!a.heroImage,cover=(a.publication?.kind==='report'?a.heroImage:null)||a.coverImage||a.image,pdf=a.publication?.files.find(f=>['report','research_manuscript','research_publisher_pdf'].includes(f.purpose)),pdfUrl=pdf?.url||a.pdfUrl;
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

  const header = (
      <header className="article-head">
        <Breadcrumbs items={crumbs.slice(0, -1)} ancestors />
        {publicationKind==="article"&&correctionNotice}
        <p className="kicker intro" style={{ "--d": 0 } as React.CSSProperties}>
          {publicationKind==='research'&&(record?.reviewerCount||0)>0&&<span className="research-reviewed-label">Peer reviewed</span>}<span className="format">{label || a.format}</span>{publicationKind==='research'&&record?.category&&<Link href={'/research/category/'+record.category.slug}>{record.category.name}</Link>}
          <Link href={topicHref(a.topic.slug, sub?.slug)}>{sub ? `${a.topic.name} · ${sub.name}` : a.topic.name}</Link>
        </p>
        <TitleHeading className="article-title intro-solid" style={{ "--d": 1 } as React.CSSProperties}>{a.title}</TitleHeading>
        {a.retraction&&<section className="retraction-notice" aria-labelledby="retraction-title" id="retraction"><h2 id="retraction-title">This paper has been retracted</h2><p><time dateTime={a.retraction.at}><PublicationDate value={a.retraction.at}/></time></p><p className="preserve-lines">{a.retraction.text}</p><p>The paper remains available as part of the scholarly record. Its downloadable PDF is marked RETRACTED.</p></section>}
        {publicationKind!=="report"&&<p className="article-dek intro" style={{ "--d": 2 } as React.CSSProperties}>{shortSummary}</p>}
        {a.publication?.kind==='report'&&<dl className="report-meta-strip">{a.publication.reportNumber&&<div><dt>Report number</dt><dd>{a.publication.reportNumber}</dd></div>}{a.publication.category&&<div><dt>Category</dt><dd><Link href={'/reports/category/'+a.publication.category.slug}>{a.publication.category.name}</Link></dd></div>}<div><dt>Published</dt><dd>{preview&&!previewPublished?'Assigned on publication':<PublicationDate value={a.publishedAt}/>}</dd></div>{pdf?.pageCount&&<div><dt>Length</dt><dd>{pdf.pageCount} {pdf.pageCount===1?'page':'pages'}</dd></div>}{pdf&&<div><dt>PDF size</dt><dd>{pdf.bytes>=1048576?(pdf.bytes/1048576).toFixed(1)+' MB':Math.ceil(pdf.bytes/1024)+' KB'}</dd></div>}</dl>}
        <div className="article-meta intro" style={{ "--d": 3 } as React.CSSProperties}>
          <div className="author-chip">
            <AuthorAvatar name={authors[0].name} src={profiles[0]?.photo?.url}/>
            <span>
              <span className="publication-byline">{authors.map((author,i)=><span key={i}>{author.profileSlug?<Link href={authorHref(author.profileSlug)} rel="author">{author.name}</Link>:author.name}{profiles[i]?.badges.includes("PSF Expert")&&<span className="reader-author-badge">PSF Expert</span>}</span>)}</span>
              <span className="author-sub">
                <time dateTime={preview&&!previewPublished?undefined:a.publishedAt}>{preview&&!previewPublished?"Publication date assigned on publication":<PublicationDate value={a.publishedAt} withTime/>}</time>
                {wasUpdated(a.publishedAt, a.modifiedAt) && (
                  <> · Updated <time dateTime={a.modifiedAt}><PublicationDate value={a.modifiedAt}/></time></>
                )}
                {!(publicationKind==='report'&&a.wordCount===0)&&<> · {a.readingMinutes} min read</>}
              </span>
            </span>
          </div>
          <div className="article-tools">{pdfUrl && <PublicationDownload className={publicationKind==='report'?'btn btn-primary':'btn btn-outline btn-sm'} url={pdfUrl} path={new URL(url).pathname}>{a.retraction?"Download retracted PDF":"Download PDF"}</PublicationDownload>}{extraTools}<span className="article-share-menu"><ShareMenu url={url} title={a.title} disabled={preview} /></span></div>
        </div>
        {publicationKind==='research'&&(record?.receivedAt||record?.acceptedAt)&&<dl className="research-publication-dates">{record.receivedAt&&<div><dt>Received</dt><dd><PublicationDate value={record.receivedAt}/></dd></div>}{record.acceptedAt&&<div><dt>Accepted</dt><dd><PublicationDate value={record.acceptedAt}/></dd></div>}</dl>}
        {publicationKind==="article"&&<div className="article-inline-sharing"><ShareRail url={url} title={a.title} disabled={preview} inline/></div>}
        {!!a.locations?.length&&<nav className="article-locations" aria-label="Places covered"><ul className="chips" role="list">{a.locations.map(location=><li key={location.id}><Link className="chip" href={'/global-watch?'+new URLSearchParams({range:'all',loc:location.id,...location.countryCode?{country:location.countryCode}:{}})}>{location.name===location.countryName?location.name:location.name+', '+location.countryName}</Link></li>)}</ul></nav>}
        {publicationKind!=="article"&&correctionNotice}
      </header>
  );

  const hero = (
(publicationKind!=="research"||!!a.coverImage)&&<figure className={"article-hero"+(portraitFallback?' article-report-hero':'')}>
        {portraitFallback?<div className="article-report-cover"><ReportCover cover={cover} title={a.title} number={a.publication?.reportNumber} year={new Date(a.publishedAt).getUTCFullYear()} priority/></div>:cover ? <div className="article-hero-media"><Image src={cover.url} unoptimized={cover.url.startsWith("/api/v1/me/media/")} alt={cover.alt || ""} width={cover.width} height={cover.height} priority sizes={publicationKind==='article'?"(max-width: 767px) calc(100vw - 32px), (max-width: 1279px) calc(100vw - 64px), 1216px":"(max-width: 1023px) 100vw, 850px"}/></div> : <div className="article-no-image" aria-hidden="true"><span>{label || a.format} · {a.topic.name}</span><strong>{a.topic.name.slice(0,1)}</strong><i/></div>}
        {cover && (cover.caption || cover.credit) && <figcaption>{cover.caption}{cover.caption && cover.credit ? " · " : ""}{cover.credit && <span className="credit-text">Image: {cover.credit}</span>}</figcaption>}
      </figure>
  );

  const body = (
        <div className="article-main">
          {contents.length > 1 && <ArticleContents headings={contents} title={tocTitle} mobile/>}
          {bodyIntro&&<div id="publication-intro" tabIndex={-1}>{bodyIntro}</div>}
          {publicationKind==='research'&&a.tags.length>0&&<section id="publication-keywords" tabIndex={-1} className="research-keywords"><h2>Keywords</h2><ul role="list" className="chips">{a.tags.map(tag=><li key={tag}><Link className="chip" href={'/search?tag='+encodeURIComponent(tag)}>{tag}</Link></li>)}</ul></section>}
          {a.publication&&<PublicationIntro record={a.publication}/>}
          {a.status === "full" ? (
            <div className="prose">
              <ArticleBlocks omitLeadingImage={publicationKind==='article'&&a.provenance.source==='pakstrategic-archive'&&hasDuplicateLeadingCover(a.blocks,cover)} numberedFigures={publicationKind!=="article"} legacyHeadings={legacyHeadings} afterFourthParagraph={!preview&&publicationKind!=="research"?<PublicAd key={a.slug} slotKey="article_inline" topic={a.topic.slug} subtopic={sub?.slug}/>:undefined} blocks={a.blocks} headingIds={headingIds} baseLevel={baseLevel} firstParagraph={firstParagraph}/>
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

          {publicationKind!=="research"&&a.tags.length>0&&<nav className="article-tags" aria-label="Article tags"><ul role="list" className="chips">{a.tags.map(tag=><li key={tag}><Link className="chip" href={"/search?tag="+encodeURIComponent(tag)}>{tag}</Link></li>)}</ul></nav>}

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
          {!preview&&publicationKind!=="research"&&<PublicAd key={a.slug} slotKey="article_sidebar" display="wide" topic={a.topic.slug} subtopic={sub?.slug}/>}
        </aside>
  );

  const shareRail = (
    <aside className="article-share-rail" aria-label="Share this publication"><ShareRail url={url} title={a.title} disabled={preview}/></aside>
  );

  return (
    <article className={"article article-kind-"+publicationKind}>
      <div className={"container article-layout"+(publicationKind!=="research"?" article-with-ad-slots":"")}>
        {publicationKind === "article" ? <>
          {header}
          {hero}
          <div className="article-body-layout">{shareRail}{body}{rail}</div>
          {related}
        </> : <>
          {shareRail}
          <div className="article-editorial">{header}{hero}{body}{related}</div>
          {rail}
        </>}
      </div>
      {!preview&&<JsonLd data={graph(articleSchema(a, canonicalPath), breadcrumbSchema(crumbs))} />}
    </article>
  );
}
