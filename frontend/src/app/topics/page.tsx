import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "@/components/Icons";
import { NavIcon } from "@/components/NavIcon";
import { PageHero } from "@/components/PageParts";
import { api } from "@/lib/api";
import { FALLBACK_TOPICS } from "@/lib/fallback";
import { allSummaries } from "@/lib/llms";
import { topicHref } from "@/lib/site";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "Topics",
  description: "Browse Pakistan Strategic Forum coverage by topic: defence, geopolitics, national affairs and history.",
  alternates: { canonical: "/topics" },
};

export default async function TopicsPage() {
  const [topics, items] = await Promise.all([api.topics().catch(() => FALLBACK_TOPICS), allSummaries().catch(() => [])]);
  return (
    <>
      <PageHero crumbs={[{ name: "Home", href: "/" }, { name: "Topics", href: "/topics" }]} eyebrow="Browse" title="Every topic," accent="every domain."
        lede="Pakistan’s strategic picture, organised so you can go straight to what you follow." />
      <div className="container page-body">
        <div className="topics-index" data-reveal>
          {topics.map((t) => {
            const inTopic = items.filter((a) => a.topic.slug === t.slug);
            return (
              <section key={t.slug} className="ti-card" data-reveal-item aria-labelledby={`ti-${t.slug}`}>
                <Link href={topicHref(t.slug)} className="ti-head">
                  <h2 id={`ti-${t.slug}`}>{t.name}</h2>
                  <span>{inTopic.length} articles <ArrowRight size={15} /></span>
                </Link>
                <p>{t.description}</p>
                <ul role="list">
                  {t.subtopics.map((s) => (
                    <li key={s.slug}>
                      <Link href={topicHref(t.slug, s.slug)}>
                        <span className="mega-col-ico"><NavIcon name={s.slug} size={16} /></span>
                        <span><strong>{s.name}</strong><em>{s.description}</em></span>
                        <span className="mega-col-n">{inTopic.filter((a) => a.topic.subtopic?.slug === s.slug).length}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </>
  );
}
