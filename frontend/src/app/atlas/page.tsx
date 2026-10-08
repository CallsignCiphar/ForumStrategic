import Link from "next/link";
import type { Metadata } from "next";
import { AtlasMap } from "@/components/atlas/AtlasMap";
import { Breadcrumbs } from "@/components/PageParts";
import { JsonLd } from "@/components/JsonLd";
import { loadAtlas } from "@/lib/atlas";
import { siteUrl } from "@/lib/site";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "Atlas — world conflicts and flashpoints map",
  description: "An interactive world map of conflicts, tensions and flashpoints — rated by severity, with why each matters for Pakistan and links to PSF reporting.",
  alternates: { canonical: "/atlas" },
};

export default async function AtlasPage() {
  const data = await loadAtlas();
  return (
    <section className="atlas-band" aria-labelledby="atlas-h">
      <div className="container">
        <div className="atlas-crumbs"><Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Atlas", href: "/atlas" }]} dark /></div>
        <div className="atlas-head">
          <div>
            <p className="eyebrow">The PSF Atlas</p>
            <h1 id="atlas-h">The world’s flashpoints, <em>through Pakistan’s eyes.</em></h1>
          </div>
          <div>
            <p className="lede">Conflicts and tensions worldwide, rated by severity — each with why it matters for Pakistan, and connected to the reporting that explains it.</p>
          </div>
        </div>
        <AtlasMap data={data} />
        <p className="atlas-foot">
          Illustrative only: locations and zones are approximate and no borders are drawn. The final status of Jammu and Kashmir is yet to be determined in
          accordance with the relevant UN Security Council resolutions. Assessments are based on public information — see our <Link href="/disclaimer#maps">Disclaimer</Link>.
        </p>
      </div>
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "CollectionPage", name: "PSF Atlas", url: siteUrl("/atlas"),
        description: "Interactive map of flashpoints around Pakistan connected to PSF coverage.",
        about: data.flashpoints.map((f) => ({ "@type": "Place", name: f.name, description: f.summary })),
      }} />
    </section>
  );
}
