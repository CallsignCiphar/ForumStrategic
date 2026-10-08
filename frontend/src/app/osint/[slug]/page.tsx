import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "@/components/Icons";
import { Breadcrumbs } from "@/components/PageParts";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { articleHref } from "@/lib/site";
import { OSINT, osint } from "@/mock/osint";
import { tracker } from "@/mock/trackers";
import { previewOnly, SHOW_PREVIEW } from "@/lib/preview";

export const revalidate = 300;
type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  if (!SHOW_PREVIEW) return [];
  return OSINT.map((o) => ({ slug: o.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const o = osint((await params).slug);
  return o ? { title: o.title, description: o.dek, robots: { index: false, follow: true } } : {};
}

export default async function OsintReportPage({ params }: Props) {
  previewOnly();
  const o = osint((await params).slug);
  if (!o) notFound();
  const source = await api.article(o.basedOn).catch(() => null);
  const images = new Map(
    (source?.blocks ?? []).flatMap((b) => (b.type === "image" ? [[b.image.url.split("/").pop()!.replace(/\.\w+$/, ""), b.image] as const] : [])),
  );
  const t = tracker(o.tracker);

  return (
    <article className="osint">
      <header className="paper-hero grain">
        <div className="container paper-hero-inner">
          <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "OSINT", href: "/osint" }, { name: o.title, href: `/osint/${o.slug}` }]} dark />
          <div className="paper-badges on-dark"><span className="paper-type">OSINT report</span></div>
          <h1 className="paper-title intro-solid">{o.title}</h1>
          <p className="page-lede">{o.dek}</p>
          <p className="osint-byline">{o.analysts.join(", ")} · {formatDate(o.date)}</p>
        </div>
      </header>
      <div className="container osint-body">
        <p className="osint-source">Sources: imagery and observations from PSF’s {" "}<Link href={articleHref(o.basedOn)}>February 2023 article on KS&amp;EW</Link>, cross-checked against programme announcements.</p>
        <section className="bottom-line">
          <h2>Bottom line</h2>
          <p>{o.bottomLine}</p>
        </section>
        <section className="findings">
          <h2>Key findings</h2>
          <ol role="list">
            {o.findings.map((f, i) => (
              <li key={i}>
                <span className="finding-num">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <p className="finding-claim">{f.claim}</p>
                  <p className="finding-evidence"><span className={`conf conf-${f.confidence.toLowerCase()}`}>{f.confidence}</span> {f.evidence}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
        <section className="evidence">
          <h2>Evidence</h2>
          <div className="evidence-grid">
            {o.evidence.map((e, i) => {
              const img = images.get(e.asset);
              return (
                <figure key={e.asset} className="evidence-item">
                  <span className="evidence-tag">E{i + 1}</span>
                  {img && <Image src={img.url} alt={e.caption} width={img.width} height={img.height} sizes="(max-width: 1023px) 100vw, 600px" />}
                  <figcaption>{e.caption}</figcaption>
                </figure>
              );
            })}
          </div>
        </section>
        <div className="osint-two">
          <section>
            <h2>Method</h2>
            <ol className="method-list">{o.method.map((m) => <li key={m}>{m}</li>)}</ol>
          </section>
          <section>
            <h2>Limitations</h2>
            <ul className="method-list">{o.limitations.map((m) => <li key={m}>{m}</li>)}</ul>
          </section>
        </div>
        {t && (
          <Link href={`/trackers/${t.slug}`} className="osint-card">
            <span className="osint-card-label">Part of the tracker</span>
            <strong>{t.title}</strong>
            <span>{t.summary}</span>
            <ArrowRight />
          </Link>
        )}
      </div>
    </article>
  );
}
