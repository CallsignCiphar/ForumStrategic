import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "@/components/Icons";
import { JsonLd } from "@/components/JsonLd";
import { PageHero } from "@/components/PageParts";
import { api } from "@/lib/api";
import { breadcrumbSchema, graph } from "@/lib/schema";
import { topicHref } from "@/lib/site";

export const revalidate = 3600;
export const metadata: Metadata = {
  title: "About",
  description: "Pakistan Strategic Forum is a Pakistan-focused publication covering defence, national security, geopolitics and military history.",
  alternates: { canonical: "/about" },
};

export default async function AboutPage() {
  const topics = await api.topics();
  const crumbs = [{ name: "Home", href: "/" }, { name: "About", href: "/about" }];
  return (
    <>
      <PageHero crumbs={crumbs} eyebrow="About PSF" title="Understanding the forces" accent="that shape Pakistan." lede="Pakistan Strategic Forum publishes reporting, explainers and analysis on defence, national security, geopolitics and military history." />
      <div className="container page-body about">
        <div className="about-grid">
          <div className="static-prose" data-reveal>
            <h2>What we cover</h2>
            <p>
              PSF helps readers understand defence developments, national security, regional affairs and strategic history. Coverage is organised
              into four desks, each with its own sections, and every article carries its author and original publication date.
            </p>
            <h2>Reporting with context</h2>
            <p>Explore reporting, explainers and analysis across defence, geopolitics, national affairs and military history. Every article carries its publication date and byline, with related coverage to help readers explore the subject in depth.</p>
            <h2>Standards</h2>
            <p>
              We distinguish news, analysis, explainers, reports and profiles; keep sources close to the claims they support; and correct errors
              openly. Read the <Link href="/editorial-policy">editorial policy</Link> or <Link href="/corrections">report a correction</Link>.
            </p>
          </div>
          <aside className="about-desks" aria-label="Desks">
            {topics.map((t, i) => (
              <Link key={t.slug} href={topicHref(t.slug)} className="desk-card">
                <span className="desk-num">{String(i + 1).padStart(2, "0")}</span>
                <span className="desk-name">{t.name}</span>
                <span className="desk-desc">{t.description}</span>
                <span className="desk-subs">{t.subtopics.map((s) => s.name).join(" · ")}</span>
                <ArrowRight className="desk-arrow" />
              </Link>
            ))}
          </aside>
        </div>
      </div>
      <JsonLd data={graph({ "@type": "AboutPage", name: "About Pakistan Strategic Forum" }, breadcrumbSchema(crumbs))} />
    </>
  );
}
