import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { formatDate } from "@/lib/format";
import { graph } from "@/lib/schema";
import { CALLS, PAPERS } from "@/mock/research";
import { PEOPLE } from "@/mock/people";
import { rPath } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };
const ROLE = { contributor: "Author", reviewer: "Reviewer", board: "Editorial board", editor: "Editor" } as const;

export function generateStaticParams() {
  return PEOPLE.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = PEOPLE.find((x) => x.slug === slug);
  return p ? { title: p.name, description: p.bio, robots: { index: false } } : {};
}

export default async function ScholarPage({ params }: Props) {
  const { slug } = await params;
  const p = PEOPLE.find((x) => x.slug === slug);
  if (!p) notFound();
  const papers = PAPERS.filter((x) => x.authors.includes(p.slug));
  const editing = CALLS.filter((c) => c.guestEditors.includes(p.slug));
  return (
    <section className="container rs-page sch-profile" aria-labelledby="sp-h">
      <header className="sp-head">
        <span className="sch-avatar lg" aria-hidden="true">{p.initials}</span>
        <div>
          <span className="sch-roles">{p.roles.map((r) => <em key={r} className={`r-${r}`}>{ROLE[r]}</em>)}</span>
          <h1 id="sp-h">{p.name}</h1>
          <p className="sp-title">{p.title} · {p.affiliation}</p>
          
        </div>
        <dl className="sp-stats">
          <div><dt>Papers</dt><dd>{papers.length}</dd></div>
          <div><dt>Reviews</dt><dd>{p.reviews ?? 0}</dd></div>
          <div><dt>Citations</dt><dd>{papers.reduce((n, x) => n + x.metrics.citations, 0)}</dd></div>
        </dl>
      </header>
      <div className="sp-grid">
        <div>
          <h2 className="g-h2">About</h2>
          <p className="sp-bio">{p.bio}</p>
          <h2 className="g-h2">Publications</h2>
          {papers.length ? (
            <ol className="sp-papers" role="list">
              {papers.map((x) => (
                <li key={x.slug}>
                  <span className={`rs-type t-${x.type.split(" ")[0].toLowerCase()}`}>{x.type}</span>
                  <h3><Link href={rPath(`/papers/${x.slug}`)}>{x.title}</Link></h3>
                  <span>{formatDate(x.dates.published)} · DOI {x.doi} · {x.metrics.citations} citations</span>
                </li>
              ))}
            </ol>
          ) : <p className="sp-empty">No PSF Research papers yet.</p>}
          {editing.length > 0 && (
            <>
              <h2 className="g-h2">Guest editing</h2>
              <ul className="sp-papers" role="list">{editing.map((c) => <li key={c.slug}><h3><Link href={rPath(`/calls#${c.slug}`)}>{c.title}</Link></h3><span>{c.issue}</span></li>)}</ul>
            </>
          )}
        </div>
        <aside className="sp-aside">
          <h2 className="g-h2">Expertise</h2>
          <ul className="pr-kw" role="list">{p.expertise.map((e) => <li key={e}><Link href={rPath(`/library?q=${encodeURIComponent(e)}`)}>{e}</Link></li>)}</ul>
          {p.roles.includes("reviewer") && <p className="sp-note">Reviews for PSF Research in these areas. Individual reviews stay anonymous; only the count is public.</p>}
        </aside>
      </div>
      <JsonLd data={graph({ "@type": "Person", name: p.name, jobTitle: p.title, affiliation: { "@type": "Organization", name: p.affiliation }, knowsAbout: p.expertise, ...(p.orcid ? { sameAs: [`https://orcid.org/${p.orcid}`] } : {}) })} />
    </section>
  );
}
