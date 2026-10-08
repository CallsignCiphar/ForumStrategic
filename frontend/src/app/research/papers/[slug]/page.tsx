import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyLink } from "@/components/CopyLink";
import { JsonLd } from "@/components/JsonLd";
import { Breadcrumbs } from "@/components/PageParts";
import { CitePanel } from "@/components/research/CiteButton";
import { PaperToc } from "@/components/research/PaperToc";
import { SaveButton } from "@/components/research/SaveButton";
import { formatDate } from "@/lib/format";
import { formatCount } from "@/lib/research";
import { loadResearch } from "@/lib/research-load";
import { graph } from "@/lib/schema";
import { articleHref, researchAbs, researchUrl, rPath, siteUrl } from "@/lib/site";
import { person } from "@/mock/people";
import { issue, PAPERS, paper } from "@/mock/research";

export const revalidate = 300;
type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return PAPERS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = paper((await params).slug);
  if (!p) return {};
  return {
    title: p.title,
    description: p.abstract,
    alternates: { canonical: researchUrl(`/papers/${p.slug}`) },
    robots: { index: false, follow: true }, // demo papers are never indexed
    // Highwire Press tags let Google Scholar index real papers once they exist.
    other: {
      citation_title: p.title,
      citation_author: p.authors.map((a) => person(a).name),
      citation_publication_date: p.dates.published.replaceAll("-", "/"),
      citation_journal_title: "PSF Research",
      citation_doi: p.doi,
      citation_keywords: p.keywords.join("; "),
    },
  };
}

const anchor = (s: string) => s.toLowerCase().replace(/^[0-9.]+\s*/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export default async function PaperPage({ params }: Props) {
  const p = paper((await params).slug);
  if (!p) notFound();
  const { cards, map, baseUrl } = await loadResearch();
  const card = cards.find((c) => c.slug === p.slug)!;
  const img = map.get(p.imageFrom)?.image;
  const authors = p.authors.map(person);
  const url = researchUrl(`/papers/${p.slug}`);
  const iss = issue(p.issue);
  const related = cards.filter((c) => c.slug !== p.slug && (c.area.topic === p.area.topic || c.keywords.some((k) => p.keywords.includes(k)))).slice(0, 3);
  const cited = p.references.filter((r) => r.articleSlug).map((r) => map.get(r.articleSlug!)).filter((a) => !!a);
  const toc = [
    { id: "key-findings", label: "Key findings" },
    { id: "abstract", label: "Abstract" },
    ...p.sections.map((s) => ({ id: anchor(s.heading), label: s.heading })),
    { id: "article-information", label: "Article information" },
    { id: "references", label: "References" },
  ];

  return (
    <article className="pr">
      <header className="pr-hero">
        <div className="container">
          <Breadcrumbs items={[{ name: "Research", href: rPath("/") }, { name: "Library", href: rPath("/library") }, { name: card.area.subName, href: rPath(`/library?area=${p.area.topic}`) }]} dark />
          <div className="pr-badges">
            <span className={`rs-type on-dark t-${p.type.split(" ")[0].toLowerCase()}`}>{p.type}</span>
            <span className="pr-badge">✓ Peer-reviewed · double-blind · {p.reviewers} reviewers</span>
            <Link href={rPath(`/library?issue=${iss.id}`)} className="pr-badge link">{iss.label}</Link>
          </div>
          <h1 className="pr-title">{p.title}</h1>
          <ul className="pr-authors" role="list">
            {authors.map((a) => (
              <li key={a.slug}>
                <Link href={rPath(`/scholars/${a.slug}`)} className="pr-author">
                  <span className="pr-initials" aria-hidden="true">{a.initials}</span>
                  <span><strong>{a.name}</strong><span>{a.title}, {a.affiliation}</span></span>
                </Link>
                
              </li>
            ))}
          </ul>
          <ol className="pr-dates" role="list" aria-label="Publication history">
            {(["received", "revised", "accepted", "published"] as const).map((k) => (
              <li key={k}><span>{k}</span><time dateTime={p.dates[k]}>{formatDate(p.dates[k])}</time></li>
            ))}
          </ol>
          <div className="pr-actions">
            <button type="button" className="btn btn-gold" disabled title="PDFs are generated once papers are live">Download PDF · {p.pages} pp</button>
            <SaveButton slug={p.slug} title={p.title} />
            <a href="#cite" className="rs-chip-btn on-dark">Cite</a>
            <CopyLink url={url} />
            <span className="pr-metrics"><strong>{formatCount(p.metrics.views)}</strong> reads · <strong>{formatCount(p.metrics.downloads)}</strong> downloads · <strong>{p.metrics.citations}</strong> citations</span>
          </div>
        </div>
      </header>

      <div className="container pr-layout">
        <PaperToc items={toc} />

        <div className="pr-body">

          <section id="key-findings" className="pr-findings" aria-labelledby="kf-h">
            <h2 id="kf-h">Key findings</h2>
            <ol>{p.keyFindings.map((k) => <li key={k}>{k}</li>)}</ol>
          </section>

          <section id="abstract" className="pr-abstract">
            <h2>Abstract</h2>
            <p>{p.abstract}</p>
            <ul className="pr-kw" role="list" aria-label="Keywords">
              {p.keywords.map((k) => <li key={k}><Link href={rPath(`/library?q=${encodeURIComponent(k)}`)}>{k}</Link></li>)}
            </ul>
          </section>

          {img && (
            <figure className="pr-figure">
              <Image src={img.url} alt="" width={img.width} height={img.height} sizes="(max-width: 900px) 100vw, 680px" />
              <figcaption><strong>Figure 1.</strong> Illustration from PSF’s archive.</figcaption>
            </figure>
          )}

          <div className="pr-text">
            {p.sections.map((s) => (
              <section key={s.heading} id={anchor(s.heading)}>
                <h2>{s.heading}</h2>
                {s.body.map((b, i) => <p key={i}>{b}</p>)}
              </section>
            ))}
          </div>

          <section id="article-information" className="pr-info">
            <h2>Article information</h2>
            <dl>
              <div><dt>Funding</dt><dd>{p.funding}</dd></div>
              <div><dt>Competing interests</dt><dd>{p.conflicts}</dd></div>
              <div><dt>Data availability</dt><dd>{p.dataAvailability}</dd></div>
              <div><dt>Peer review</dt><dd>Double-blind review by {p.reviewers} independent reviewers, followed by editorial and final approval. <Link href={rPath("/guidelines#process")}>How review works</Link></dd></div>
              <div><dt>Licence</dt><dd>Free to read. Text licensed CC BY 4.0 once papers are live.</dd></div>
            </dl>
            <h3>Versions &amp; corrections</h3>
            <ol className="pr-versions" role="list">
              {p.versions.map((v) => <li key={v.date + v.note}><time dateTime={v.date}>{formatDate(v.date)}</time><span>{v.note}</span></li>)}
            </ol>
          </section>

          <section id="references" className="pr-refs">
            <h2>References</h2>
            <ol>
              {p.references.map((r) => (
                <li key={r.text}>{r.text} {r.articleSlug && <Link href={articleHref(r.articleSlug)}>Read on PSF →</Link>}</li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="pr-rail">
          <section id="cite" className="pr-card" aria-labelledby="cite-h">
            <h2 id="cite-h">Cite this paper</h2>
            <CitePanel c={{ title: p.title, authors: authors.map((a) => a.name), year: p.dates.published.slice(0, 4), doi: p.doi, url, issue: iss.label }} />
          </section>
          <section className="pr-card" aria-labelledby="facts-h">
            <h2 id="facts-h">At a glance</h2>
            <dl className="pr-facts">
              <div><dt>DOI</dt><dd>{p.doi}</dd></div>
              <div><dt>Area</dt><dd><Link href={rPath(`/library?area=${p.area.topic}`)}>{card.area.topicName} · {card.area.subName}</Link></dd></div>
              <div><dt>Issue</dt><dd>{iss.label}</dd></div>
              <div><dt>Length</dt><dd>{p.pages} pages</dd></div>
              <div><dt>Time to publish</dt><dd>{Math.round((new Date(p.dates.published).getTime() - new Date(p.dates.received).getTime()) / 86400000)} days</dd></div>
            </dl>
          </section>
          {cited.length > 0 && (
            <section className="pr-card" aria-labelledby="cited-h">
              <h2 id="cited-h">Builds on PSF reporting</h2>
              <ul className="pr-mini" role="list">
                {cited.map((a) => <li key={a!.slug}><Link href={articleHref(a!.slug)}>{a!.title}</Link><span>{formatDate(a!.publishedAt)}</span></li>)}
              </ul>
            </section>
          )}
          {related.length > 0 && (
            <section className="pr-card" aria-labelledby="rel-h">
              <h2 id="rel-h">Related research</h2>
              <ul className="pr-mini" role="list">
                {related.map((c) => <li key={c.slug}><Link href={rPath(`/papers/${c.slug}`)}>{c.title}</Link><span>{c.type} · {c.authors[0].name}</span></li>)}
              </ul>
            </section>
          )}
        </aside>
      </div>
      <JsonLd data={graph({
        "@type": "ScholarlyArticle", headline: p.title, abstract: p.abstract, datePublished: p.dates.published, keywords: p.keywords.join(", "),
        identifier: { "@type": "PropertyValue", propertyID: "DOI", value: p.doi },
        author: authors.map((a) => ({ "@type": "Person", name: a.name, affiliation: a.affiliation, ...(a.orcid ? { sameAs: `https://orcid.org/${a.orcid}` } : {}) })),
        isPartOf: { "@type": "PublicationIssue", name: iss.label }, url: researchAbs(baseUrl, `/papers/${p.slug}`),
      })} />
    </article>
  );
}
