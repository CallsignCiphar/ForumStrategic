import type { Metadata } from "next";
import { ResearchLibrary } from "@/components/research/ResearchLibrary";
import { loadResearch } from "@/lib/research-load";
import { researchUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Research library",
  description: "Search and filter every PSF Research paper, policy brief and Emerging Scholars paper by type, area and issue.",
  alternates: { canonical: researchUrl("/library") },
};

type Props = { searchParams: Promise<Record<string, string | undefined>> };

export default async function LibraryPage({ searchParams }: Props) {
  const [{ cards, topics, baseUrl }, sp] = await Promise.all([loadResearch(), searchParams]);
  return (
    <section className="container rs-page" aria-labelledby="lib-h">
      <header className="rs-head">
        <p className="rs-eyebrow">Library</p>
        <h1 id="lib-h">Every paper, <em>searchable.</em></h1>
        <p>Filter by type, research area or issue. Save papers to your library and cite them in five styles.</p>
      </header>
      <ResearchLibrary papers={cards} areas={topics.map((t) => ({ slug: t.slug, name: t.name }))} baseUrl={baseUrl}
        initial={{ q: sp.q, type: sp.type, area: sp.area, issue: sp.issue, sort: sp.sort }} />
    </section>
  );
}
