import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { PageHero, Pagination, RiverItem } from "@/components/PageParts";
import { api } from "@/lib/api";
import { pageParam, str } from "@/lib/params";
import { indexingAllowed } from "@/lib/site";
import { breadcrumbSchema, collectionSchema, graph } from "@/lib/schema";

export const revalidate = 300;
const FORMATS = ["News", "Analysis", "Explainer", "Report", "Profile"] as const;
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const sp = await searchParams;
  const page = pageParam(sp.page);
  const format = str(sp.format);
  return {
    title: format ? `Latest ${format.toLowerCase()}` : "Latest",
    description: "Every Pakistan Strategic Forum article, newest first, with original publication dates.",
    alternates: { canonical: "/latest" },
    robots: !indexingAllowed() ? { index: false, follow: false } : format || page > 1 ? { index: false, follow: true } : undefined,
  };
}

export default async function LatestPage({ searchParams }: Props) {
  const sp = await searchParams;
  const page = pageParam(sp.page);
  const format = FORMATS.find((f) => f === str(sp.format));
  const data = await api.articles({ page, pageSize: 12, ...(format ? { format } : {}) });
  const q = (p: number, f: string | null = format ?? null) => {
    const params = new URLSearchParams();
    if (f) params.set("format", f);
    if (p > 1) params.set("page", String(p));
    const s = params.toString();
    return `/latest${s ? `?${s}` : ""}`;
  };
  const crumbs = [{ name: "Home", href: "/" }, { name: "Latest", href: "/latest" }];
  return (
    <>
      <PageHero crumbs={crumbs} eyebrow="Pakistan Strategic Forum" title="Latest" accent="coverage" lede="Reporting, analysis and perspectives on defence, geopolitics and national security.">
        <ul className="chips chips-dark" role="list" aria-label="Filter by format">
          <li><Link className="chip" href={q(1, null)} aria-current={!format ? "page" : undefined}>All formats</Link></li>
          {FORMATS.map((f) => (
            <li key={f}><Link className="chip" href={q(1, f)} aria-current={format === f ? "page" : undefined}>{f}</Link></li>
          ))}
        </ul>
        <p className="page-count">{data.total} {data.total === 1 ? "article" : "articles"}</p>
      </PageHero>
      <div className="container page-body" data-reveal>
        <ol className="river" role="list">
          {data.items.map((a, i) => <RiverItem key={a.slug} article={a} priority={i === 0} />)}
        </ol>
        <Pagination page={data.page} pageCount={data.pageCount} hrefFor={(p) => q(p)} />
      </div>
      <JsonLd data={graph(collectionSchema("Latest", "Every Pakistan Strategic Forum article, newest first.", "/latest", data.items), breadcrumbSchema(crumbs))} />
    </>
  );
}
