import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "@/components/Icons";
import { JsonLd } from "@/components/JsonLd";
import { PageHero } from "@/components/PageParts";
import { api } from "@/lib/api";
import { formatMonthYear } from "@/lib/format";
import { breadcrumbSchema, graph } from "@/lib/schema";
import { topicHref } from "@/lib/site";

export const revalidate = 3600;
export const metadata: Metadata = {
  title: "About",
  description: "Pakistan Strategic Forum is a Pakistan-focused publication covering defence, national security, geopolitics and military history.",
  alternates: { canonical: "/about" },
};

export default async function AboutPage() {
  const [topics, home] = await Promise.all([api.topics(), api.home().catch(() => null)]);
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
            <h2>In our own words</h2>
            <blockquote>
              “Pakistan Strategic Forum (PSF) is an independent Pakistan National Policy and Defense Research Agency run by a team of researchers &amp;
              analysts covering various topics of national significance such as Geo Politics, Defense and Economics.”
              <cite>— PakStrategic About page, archived September 2024</cite>
            </blockquote>
            <p className="note">This is the organisation’s historical self-description. A current description will be confirmed by the editors.</p>
            <h2>The archive</h2>
            <p>
              The site is being rebuilt from the PakStrategic archive{home ? `, which spans ${formatMonthYear(home.stats.earliest)} to ${formatMonthYear(home.stats.latest)}` : ""}.
              Restored articles keep their original text, bylines, dates and captions. Where the full text is still being migrated, we show the
              original summary and link to the archived copy.
            </p>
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
