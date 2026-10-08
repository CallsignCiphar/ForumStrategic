import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "@/components/Icons";
import { PageHero } from "@/components/PageParts";
import { articleMap } from "@/lib/demo";
import { formatDate } from "@/lib/format";
import { TRACKERS } from "@/mock/trackers";
import { previewOnly } from "@/lib/preview";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "Trackers",
  description: "Live timelines that follow developing stories — official statements, reporting, OSINT and analysis in one place.",
  alternates: { canonical: "/trackers" },
};

export default async function TrackersPage() {
  previewOnly();
  const map = await articleMap();
  return (
    <>
      <PageHero crumbs={[{ name: "Home", href: "/" }, { name: "Trackers", href: "/trackers" }]} eyebrow="Live coverage" title="Trackers"
        lede="Every developing story gets one living page: what we know, what changed, and the evidence behind each update." />
      <div className="container page-body">
        <div className="tracker-grid" data-reveal>
          {TRACKERS.map((t) => {
            const cover = map.get(t.coverSlug);
            const latest = t.entries[0];
            const latestArticle = latest.articleSlug ? map.get(latest.articleSlug) : undefined;
            return (
              <Link key={t.slug} href={`/trackers/${t.slug}`} className="tracker-card story" data-reveal-item>
                <div className="tracker-card-media duo">
                  {cover?.image && <Image src={cover.image.url} alt="" fill sizes="(max-width: 1023px) 100vw, 400px" />}
                  <span className={`status-pill status-${t.status.toLowerCase()}`}><span className="status-dot" />{t.status}</span>
                </div>
                <div className="tracker-card-body">
                  <p className="kicker">{t.topic}</p>
                  <h2 className="tracker-card-title"><span className="headline-text">{t.title}</span></h2>
                  <p className="tracker-card-summary">{t.summary}</p>
                  <div className="tracker-card-latest">
                    <span>Latest · {formatDate(latestArticle?.publishedAt ?? latest.date)}</span>
                    <strong>{latestArticle?.title ?? latest.headline}</strong>
                  </div>
                  <span className="tracker-card-cta">{t.entries.length} updates <ArrowRight size={16} /></span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </>
  );
}
