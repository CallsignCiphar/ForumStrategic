import Link from "next/link";
import type { Metadata } from "next";
import { AtlasMap } from "@/components/atlas/AtlasMap";
import { Breadcrumbs } from "@/components/PageParts";
import { JsonLd } from "@/components/JsonLd";
import { loadAtlas } from "@/lib/atlas";
import { siteUrl } from "@/lib/site";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "Atlas — explore PSF coverage",
  description: "An interactive map connecting places, regional security and international affairs with PSF reporting and analysis.",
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
            <h1 id="atlas-h">{data.flashpoints.length ? "The world’s flashpoints," : "Explore our coverage,"} <em>through Pakistan’s eyes.</em></h1>
          </div>
          <div>
            <p className="lede">Explore regional security and international affairs through PSF reporting. Select a location to discover the stories behind it.</p>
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
