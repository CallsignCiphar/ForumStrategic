import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "@/components/Icons";
import { PageHero } from "@/components/PageParts";
import { formatDate } from "@/lib/format";
import { OSINT } from "@/mock/osint";
import { researchHref } from "@/lib/site";
import { previewOnly } from "@/lib/preview";

export const metadata: Metadata = { title: "OSINT reports", description: "Open-source investigations from Pakistan Strategic Forum.", alternates: { canonical: "/osint" } };

export default function OsintIndex() {
  previewOnly();
  return (
    <>
      <PageHero crumbs={[{ name: "Home", href: "/" }, { name: "Research", href: researchHref("/") }, { name: "OSINT", href: "/osint" }]} eyebrow="OSINT desk" title="Evidence," accent="shown openly."
        lede="Open-source investigations with stated methods, graded confidence and archived sources — so readers can check our work." />
      <div className="container page-body">
        <div className="method-strip" data-reveal>
          {[["01", "Collect", "Satellite imagery, published photographs, official documents and footage."], ["02", "Verify", "Geolocate, chronolocate and cross-check against independent sources."], ["03", "Grade", "Every finding is labelled Confirmed, Likely or Unverified."], ["04", "Archive", "Every source is preserved at publication so the evidence survives."]].map(([n, h, t]) => (
            <div key={n} data-reveal-item><span>{n}</span><h2>{h}</h2><p>{t}</p></div>
          ))}
        </div>
        {OSINT.map((o) => (
          <Link key={o.slug} href={`/osint/${o.slug}`} className="osint-card large" data-reveal-item>
            <span className="osint-card-label">OSINT report · {formatDate(o.date)}</span>
            <strong>{o.title}</strong>
            <span>{o.dek}</span>
            <ArrowRight />
          </Link>
        ))}
      </div>
    </>
  );
}
