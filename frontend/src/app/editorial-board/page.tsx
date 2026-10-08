import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/PageParts";
import { PEOPLE } from "@/mock/people";
import { researchHref } from "@/lib/site";
import { previewOnly } from "@/lib/preview";

export const metadata: Metadata = { title: "Editorial board", description: "The academics and senior analysts who review PSF research.", alternates: { canonical: "/editorial-board" }, robots: { index: false, follow: true } };

export default function BoardPage() {
  previewOnly();
  const board = PEOPLE.filter((p) => p.roles.includes("board"));
  return (
    <>
      <PageHero crumbs={[{ name: "Home", href: "/" }, { name: "Research", href: researchHref("/") }, { name: "Editorial board", href: "/editorial-board" }]} eyebrow="PSF Research" title="Editorial" accent="board"
        lede="Senior academics and practitioners who review submissions, mentor emerging scholars and uphold PSF's standards." />
      <div className="container page-body">
        <div className="board-grid" data-reveal>
          {board.map((p) => (
            <article key={p.slug} className="board-card" data-reveal-item>
              <span className="author-initials large">{p.initials}</span>
              <h2>{p.name}</h2>
              <p className="board-title">{p.title}</p>
              <p className="board-aff">{p.affiliation}</p>
              <p className="board-bio">{p.bio}</p>
              <ul className="chips" role="list">{p.expertise.map((x) => <li key={x}><span className="chip">{x}</span></li>)}</ul>
            </article>
          ))}
        </div>
        <section className="process" data-reveal>
          <h2 className="entity-h">How review works</h2>
          <ol className="process-steps" role="list">
            {[["Submit", "Authors submit through PSF Portal with sources and a declaration of interests."], ["Desk check", "An editor checks scope, originality and basic quality within a week."], ["Peer review", "Two reviewers assess the work double-blind and recommend a decision."], ["Revise", "Authors respond point by point; reviewers check the revision."], ["Final check", "Editors copyedit, fact-check and run a sensitivity review."], ["Publish", "The paper is published with its review dates and a citable DOI."]].map(([h, t], i) => (
              <li key={h} data-reveal-item><span>{String(i + 1).padStart(2, "0")}</span><strong>{h}</strong><p>{t}</p></li>
            ))}
          </ol>
          <p className="fact-note">Reviewer guidelines and conflict-of-interest rules will be published here. <Link href="/write">Interested in writing?</Link></p>
        </section>
      </div>
    </>
  );
}
