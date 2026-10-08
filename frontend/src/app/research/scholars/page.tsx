import type { Metadata } from "next";
import Link from "next/link";
import { PAPERS } from "@/mock/research";
import { PEOPLE } from "@/mock/people";
import { rPath, researchUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Scholars",
  description: "The authors, reviewers and editorial board members behind PSF Research.",
  alternates: { canonical: researchUrl("/scholars") },
};

const ROLE = { contributor: "Author", reviewer: "Reviewer", board: "Editorial board", editor: "Editor" } as const;

export default function ScholarsPage() {
  const people = PEOPLE.map((p) => ({ ...p, papers: PAPERS.filter((x) => x.authors.includes(p.slug)).length }));
  return (
    <section className="container rs-page" aria-labelledby="sch-h">
      <header className="rs-head">
        <p className="rs-eyebrow">Scholars</p>
        <h1 id="sch-h">The people behind <em>the research.</em></h1>
        <p>Authors, reviewers and editors — with their expertise, publications and review record.</p>
      </header>
      <ul className="sch-grid" role="list">
        {people.map((p) => (
          <li key={p.slug}>
            <Link href={rPath(`/scholars/${p.slug}`)} className="sch-card">
              <span className="sch-avatar" aria-hidden="true">{p.initials}</span>
              <span className="sch-roles">{p.roles.map((r) => <em key={r} className={`r-${r}`}>{ROLE[r]}</em>)}</span>
              <strong>{p.name}</strong>
              <span className="sch-title">{p.title}</span>
              <span className="sch-aff">{p.affiliation}</span>
              <span className="sch-exp">{p.expertise.join(" · ")}</span>
              <span className="sch-stats"><b>{p.papers}</b> papers <b>{p.reviews ?? 0}</b> reviews</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
