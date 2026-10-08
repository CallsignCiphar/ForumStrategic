import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "@/components/Icons";
import { JsonLd } from "@/components/JsonLd";
import { ArticleCard, Breadcrumbs } from "@/components/PageParts";
import { articleMap } from "@/lib/demo";
import { breadcrumbSchema, graph } from "@/lib/schema";
import { articleHref, siteUrl } from "@/lib/site";
import { ENTITIES, entity } from "@/mock/knowledge";
import { tracker } from "@/mock/trackers";
import { previewOnly, SHOW_PREVIEW } from "@/lib/preview";

export const revalidate = 300;
type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  if (!SHOW_PREVIEW) return [];
  return ENTITIES.map((e) => ({ slug: e.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const e = entity((await params).slug);
  return e ? { title: `${e.name} — key facts and coverage`, description: e.summary, alternates: { canonical: `/knowledge/${e.slug}` } } : {};
}

export default async function EntityPage({ params }: Props) {
  previewOnly();
  const e = entity((await params).slug);
  if (!e) notFound();
  const map = await articleMap();
  const img = map.get(e.imageFrom)?.image;
  const articles = e.articles.map((s) => map.get(s)).filter((a) => a !== undefined);
  const crumbs = [{ name: "Home", href: "/" }, { name: "Knowledge", href: "/knowledge" }, { name: e.name, href: `/knowledge/${e.slug}` }];

  return (
    <article className="entity">
      <header className="entity-hero grain">
        <div className="entity-hero-media duo duo-deep" aria-hidden="true">{img && <Image src={img.url} alt="" fill priority sizes="100vw" />}</div>
        <div className="container entity-hero-inner">
          <Breadcrumbs items={crumbs} dark />
          <p className="page-eyebrow">{e.kind} · {e.domain}</p>
          <h1 className="page-title intro-solid">{e.name}</h1>
          <p className="page-lede">{e.summary}</p>
        </div>
      </header>
      <div className="container entity-layout">
        <section className="fact-sheet" aria-labelledby="facts-h">
          <h2 id="facts-h">Key facts</h2>
          <dl>
            {e.facts.map((f) => (
              <div key={f.label}>
                <dt>{f.label}</dt>
                <dd>{f.value}<Link href={articleHref(f.source)} className="fact-source" title={map.get(f.source)?.title}>Source</Link></dd>
              </div>
            ))}
          </dl>
          <p className="fact-note">Every fact links to the PSF article it comes from.</p>
        </section>
        <div className="entity-main">
          {e.trackers.map((s) => {
            const t = tracker(s);
            return t ? (
              <Link key={s} href={`/trackers/${s}`} className="osint-card">
                <span className="osint-card-label">Live tracker · {t.status}</span>
                <strong>{t.title}</strong>
                <span>{t.summary}</span>
                <ArrowRight />
              </Link>
            ) : null;
          })}
          <h2 className="entity-h">Coverage</h2>
          <div className="card-grid two">
            {articles.map((a) => <ArticleCard key={a.slug} article={a} />)}
          </div>
        </div>
      </div>
      <JsonLd data={graph({ "@type": "Thing", name: e.name, description: e.summary, url: siteUrl(`/knowledge/${e.slug}`), subjectOf: articles.map((a) => ({ "@type": "Article", headline: a.title, url: siteUrl(articleHref(a.slug)) })) }, breadcrumbSchema(crumbs))} />
    </article>
  );
}
