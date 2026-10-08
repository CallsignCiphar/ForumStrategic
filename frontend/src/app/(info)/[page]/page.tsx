import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckIcon } from "@/components/Icons";
import { PageHero } from "@/components/PageParts";
import { PolicyView } from "@/components/policy/PolicyView";
import { getInfoPage, INFO_PAGES } from "@/lib/pages";
import { getPolicy } from "@/lib/policies";

export const dynamicParams = false;
type Props = { params: Promise<{ page: string }> };

export function generateStaticParams() {
  return INFO_PAGES.map((p) => ({ page: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).page;
  const policy = getPolicy(slug);
  if (policy) return { title: policy.title, description: policy.summary, alternates: { canonical: `/${policy.slug}` } };
  const p = getInfoPage(slug);
  if (!p) return {};
  // Placeholder pages stay out of search results until the owner approves final copy.
  return { title: p.title, description: p.summary, alternates: { canonical: `/${p.slug}` }, robots: { index: false, follow: true } };
}

export default async function InfoPage({ params }: Props) {
  const slug = (await params).page;
  const policy = getPolicy(slug);
  if (policy) return <PolicyView policy={policy} />;
  const p = getInfoPage(slug);
  if (!p) notFound();
  return (
    <>
      <PageHero crumbs={[{ name: "Home", href: "/" }, { name: p.title, href: `/${p.slug}` }]} eyebrow="Pakistan Strategic Forum" title={p.title} lede={p.summary} />
      <div className="container page-body">
        <div className="info-card" data-reveal>
          <p className="info-status">Copy awaiting editorial approval</p>
          <h2>This page will cover</h2>
          <ul role="list" className="info-list">
            {p.willContain.map((item) => (
              <li key={item}><CheckIcon size={18} /> {item}</li>
            ))}
          </ul>
          <p className="info-note">
            We publish policies only once the editors have approved them, rather than reusing outdated text. In the meantime, see <Link href="/about">About PSF</Link>.
          </p>
        </div>
      </div>
    </>
  );
}
