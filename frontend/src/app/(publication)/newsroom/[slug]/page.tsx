import {NewsroomTypeLabel} from '@/components/newsroom/NewsroomTypeLabel';
import {NewsroomRegions} from '@/components/newsroom/NewsroomRegions';
import {shareMetadata} from '@/lib/share-metadata';
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { api, ApiRequestError } from "@/lib/api";
import { Breadcrumbs } from "@/components/PageParts";
import { JsonLd } from "@/components/JsonLd";
import {graph,breadcrumbSchema} from "@/lib/schema";
import { ShareMenu } from "@/components/ShareMenu";
import { siteUrl } from "@/lib/site";
import "@/styles/newsroom.css";
type Props = { params: Promise<{ slug: string }> };
export const revalidate = 30;
async function load(slug: string) { try { return await api.newsroomPost(slug); } catch (e) { if (e instanceof ApiRequestError && e.status === 404) notFound(); throw e; } }
export async function generateMetadata({params}:Props):Promise<Metadata>{return shareMetadata('newsroom',(await params).slug);}
export default async function NewsroomPostPage({ params }: Props) {
  const n = await load((await params).slug);
  const [moreFeed,related]=await Promise.all([
    api.newsroom({pageSize:5,sort:"latest",exclude:n.slug,includeSummary:"true"}).catch(()=>null),
    n.locationDetails?.countryCode?api.coverageItems({range:"all",types:"article,report,research",country:n.locationDetails.countryCode,pageSize:"3"}).then(r=>r.items).catch(()=>[]):Promise.resolve([]),
  ]);
  const more=moreFeed?.items||[];
  const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi" }).format(new Date(n.publishedAt));
  return <article className="newsroom-post container page-body"><JsonLd data={graph({
    "@type":"NewsArticle","@id":siteUrl("/newsroom/"+n.slug)+"#article",url:siteUrl("/newsroom/"+n.slug),headline:n.headline,
    datePublished:n.publishedAt,dateModified:n.updatedAt,inLanguage:"en-GB",isAccessibleForFree:true,
    author:{"@type":"Organization",name:"PSF Newsroom"},publisher:{"@id":siteUrl("/#organization")},
    ...(n.image?{image:n.image.url}:{}),...(n.topic?{articleSection:n.topic.name}:{}),...(n.sourceUrl?{citation:n.sourceUrl}:{}),
  },breadcrumbSchema([{name:"Home",href:"/"},{name:"Newsroom",href:"/newsroom"},{name:n.headline,href:"/newsroom/"+n.slug}]))}/><Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Newsroom", href: "/newsroom" }, { name: n.type||"Update", href: "/newsroom/" + n.slug }]} />
    <div className="newsroom-detail-layout"><div className="newsroom-detail-main"><div className="newsroom-meta">{n.breaking && <span className="breaking-label">Breaking</span>}<NewsroomTypeLabel type={n.type||'Update'}/><span>PSF Newsroom</span>{n.location && <span>{n.location}</span>}{n.topic&&<Link href={"/topics/"+n.topic.slug}>{n.topic.name}</Link>}</div>
    <h1 className="article-title">{n.headline}</h1><div className="newsroom-post-meta"><time dateTime={n.publishedAt}>{date} PKT</time><ShareMenu url={siteUrl("/newsroom/" + n.slug)} title={n.headline} /></div>
    {n.image && <figure><Image src={n.image.url} width={n.image.width} height={n.image.height} alt={n.image.alt} sizes="(max-width:767px) 100vw, 720px" priority />{n.image.credit && <figcaption>{n.image.credit}</figcaption>}</figure>}
    <div className="prose newsroom-post-body" dangerouslySetInnerHTML={{ __html: n.summary }} />
    {n.sourceUrl && <p className="newsroom-source">Source: <a href={n.sourceUrl} target="_blank" rel="noopener noreferrer">{n.sourceLabel || "Original statement"}</a></p>}
    <Link href="/newsroom" className="btn btn-outline">Back to newsroom</Link>
    {more.length>0&&<section className="newsroom-related" aria-labelledby="more-newsroom"><h2 id="more-newsroom">More from the Newsroom</h2><ol role="list">{more.map(item=><li key={item.id}><Link href={"/newsroom/"+item.slug}><time dateTime={item.publishedAt}>{new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",timeZone:"Asia/Karachi"}).format(new Date(item.publishedAt))} PKT</time><strong>{item.headline}</strong></Link></li>)}</ol></section>}
    {related.length>0&&<section className="newsroom-related" aria-labelledby="related-newsroom"><h2 id="related-newsroom">Related coverage in {n.locationDetails?.countryName}</h2><ol role="list">{related.map(item=><li key={item.id}><Link href={item.href}><span className="newsroom-related-kind">{item.kind==="research"?"Research":item.kind==="report"?"Report":item.format}</span><strong>{item.title}</strong></Link></li>)}</ol></section>}
    </div><NewsroomRegions regions={moreFeed?.regions||[]}/></div>
  </article>;
}
