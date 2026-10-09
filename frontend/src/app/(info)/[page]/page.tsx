import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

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
      <div className="container page-body info-sections">
        {slug === "contact" && <>
          <section className="info-card"><h2>Editorial and corrections</h2><p>For a factual error, image credit or a concern about an article, use “Report a problem” on the article page. Include the passage in question and any supporting sources so the editorial team can assess it.</p><div className="info-actions"><Link className="btn btn-primary" href="/latest">Find an article</Link><Link className="btn btn-outline" href="/corrections">Corrections policy</Link></div></section>
          <section className="info-card"><h2>Contribute to PSF</h2><p>We cover defence, geopolitics, national affairs and strategic history. Read our contributor guidance for the application process, accepted formats and editorial requirements.</p><div className="info-actions"><Link className="btn btn-primary" href="/publish-with-us">Contributor guidance</Link><Link className="btn btn-outline" href="/copyright">Rights and permissions</Link></div></section>
        </>}
        {slug === "publish-with-us" && <>
          <section className="info-card"><h2>Bring evidence. Add perspective.</h2><p>PSF welcomes original reporting, analysis and explainers on defence, regional affairs, public policy and strategic history. Research papers and policy briefs follow the Research review process.</p><h3>Prepare your manuscript</h3><ul className="info-list"><li>Use a clear headline, a concise abstract and relevant keywords.</li><li>Support factual claims with credible sources and distinguish evidence from assessment.</li><li>Credit images and quotations, and confirm permission to use them.</li><li>Disclose relevant affiliations, conflicts of interest and substantial use of AI tools.</li></ul></section>
          <section className="info-card"><h2>Application and submission</h2><p>Create an account in the PSF Portal, verify your email and apply for contributor access. Approved contributors can save a draft, confirm the author declaration and submit it for editorial consideration. Publication is subject to review and acceptance.</p><div className="info-actions"><a className="btn btn-primary" href={`${(process.env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:3002").replace(/\/+$/, "")}/apply`}>Apply to contribute</a><Link className="btn btn-outline" href="/contributor-agreement">Contributor Agreement</Link></div></section>
        </>}
        {slug === "collaborations" && <section className="info-card"><h2>Research, dialogue and public understanding</h2><p>Our editorial focus connects defence, regional security, public policy and strategic history. Published work is assessed on its evidence, relevance and contribution to informed discussion.</p><p>Individual researchers and institutional authors can use the contributor process. Any affiliation or support relevant to the work must be disclosed; editorial review applies to all submissions.</p><div className="info-actions"><Link className="btn btn-primary" href="/publish-with-us">Contribute research or analysis</Link><Link className="btn btn-outline" href="/editorial-policy">Editorial standards</Link></div></section>}
        {slug === "advertising" && <section className="info-card"><h2>Editorial independence comes first</h2><p>PSF does not currently offer advertising placements through this website. There is no self-service advertising or paid-placement booking.</p><p>Our editorial decisions follow the publication’s sourcing, disclosure and independence standards. Commercial support does not guarantee coverage or acceptance of a submission.</p><div className="info-actions"><Link className="btn btn-primary" href="/editorial-policy">Read our editorial policy</Link><Link className="btn btn-outline" href="/about">About PSF</Link></div></section>}
      </div>
    </>
  );
}
