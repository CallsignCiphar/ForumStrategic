import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PageHero } from "@/components/PageParts";
import { articleMap } from "@/lib/demo";
import { ENTITIES } from "@/mock/knowledge";
import { previewOnly } from "@/lib/preview";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "Knowledge base",
  description: "Reference pages on Pakistan's defence platforms, programmes and institutions — every fact linked to its source.",
  alternates: { canonical: "/knowledge" },
};

export default async function KnowledgeIndex() {
  previewOnly();
  const map = await articleMap();
  const groups = [...new Set(ENTITIES.map((e) => e.domain))];
  return (
    <>
      <PageHero crumbs={[{ name: "Home", href: "/" }, { name: "Knowledge", href: "/knowledge" }]} eyebrow="Reference" title="The knowledge" accent="base"
        lede="Platforms, programmes and institutions — each with key facts sourced to our reporting, and everything we have written about them." />
      <div className="container page-body">
        {groups.map((g) => (
          <section key={g} className="kb-group" data-reveal>
            <h2 className="kb-group-title">{g}</h2>
            <div className="kb-grid">
              {ENTITIES.filter((e) => e.domain === g).map((e) => {
                const img = map.get(e.imageFrom)?.image;
                return (
                  <Link key={e.slug} href={`/knowledge/${e.slug}`} className="kb-card story" data-reveal-item>
                    <span className="kb-card-media duo">{img && <Image src={img.url} alt="" fill sizes="(max-width: 639px) 100vw, 380px" />}</span>
                    <span className="kb-kind">{e.kind}</span>
                    <strong className="kb-name">{e.name}</strong>
                    <span className="kb-summary">{e.summary}</span>
                    <span className="kb-meta">{e.facts.length} sourced facts · {e.articles.length} articles</span>
                  </Link>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
