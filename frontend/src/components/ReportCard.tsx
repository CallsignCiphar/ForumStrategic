import {PublicationDownload} from "./PublicationDownload";
import type {ArticleSummary} from '@psf/contracts';
import {ReportCover} from './ReportCover';
import Link from 'next/link';
import {Byline,Headline,Kicker} from './Story';
import {contentHref} from '@/lib/site';
export function ReportCard({article,featured=false,priority=featured,headingLevel}:{article:ArticleSummary;featured?:boolean;priority?:boolean;headingLevel?:'h2'|'h3'}) {
 const file=article.publicationDownload,cover=article.publicationCover||article.image;
 return <article className={"report-card story"+(featured?" report-featured":"")}>
 <Link href={contentHref(article)} className="report-card-cover" tabIndex={-1} aria-hidden="true"><ReportCover cover={cover} title={article.title} year={new Date(article.publishedAt).getUTCFullYear()} number={article.reportNumber} priority={priority} decorative/></Link>
 <div className="report-card-body">{featured&&<p className="featured-label">Featured report</p>}<Kicker article={article} compact/>{article.reportNumber&&<p className="report-number">{article.reportNumber}</p>}<Headline article={article} as={headingLevel||(featured?"h2":"h3")} size={featured?"lg":"md"}/><p className="dek clamp-3">{article.summary}</p><Byline article={article} short={!featured} readTime={false}/>
 <div className="report-card-actions">{featured&&<Link className="btn btn-primary" href={contentHref(article)}>Read report</Link>}{file?.mime==='application/pdf'&&<PublicationDownload className={featured?"btn btn-outline":"report-card-download"} url={file.url} path={contentHref(article)}>Download PDF{file.pageCount?` · ${file.pageCount} ${file.pageCount===1?'page':'pages'}`:''}</PublicationDownload>}</div>
 </div></article>;
}
