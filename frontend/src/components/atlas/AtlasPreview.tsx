import Link from "next/link";
import { ArrowRight } from "@/components/Icons";
import type { AtlasData } from "@/lib/atlas";
import { SpinningGlobe } from "./SpinningGlobe";
import "./atlas.css";

const KIND = { "Active conflict": "active", "High tension": "high", Watch: "watch" } as const;
const order = { "Active conflict": 0, "High tension": 1, Watch: 2 } as const;

/** Homepage teaser for the Atlas: a still of the map plus the flashpoint list. */
export function AtlasPreview({ data }: { data: AtlasData }) {
  const { flashpoints } = data;
  const bySeverity = [...flashpoints].sort((a, b) => order[a.status] - order[b.status]);
  // Pakistan's own fronts first, then the most severe elsewhere.
  const shown = [...bySeverity.filter((f) => f.region === "south-asia").slice(0, 3), ...bySeverity.filter((f) => f.region !== "south-asia").slice(0, 3)];
  const active = flashpoints.filter((f) => f.status === "Active conflict").length;
  return (
    <section className="atlas-band atlas-teaser" aria-labelledby="atlas-teaser-h">
      <div className="container atlas-teaser-grid">
        <div className="atlas-teaser-copy">
          <p className="eyebrow">The PSF Atlas</p>
          <h2 id="atlas-teaser-h">{flashpoints.length ? "The world’s flashpoints," : "Explore our coverage,"} <em>through Pakistan’s eyes.</em></h2>
          <p className="lede">
            {flashpoints.length > 0
              ? <>{flashpoints.length} conflicts and tensions worldwide{active > 0 && <> — {active} of them active wars</>} — each with why it matters for Pakistan and the reporting that explains it.</>
              : <>Explore the places behind our reporting. Find analysis on regional security, international relations and the issues that matter for Pakistan.</>}
          </p>
          {shown.length > 0 && <ul role="list" className="atlas-teaser-list">
            {shown.map((f) => (
              <li key={f.id}>
                <Link href={`/atlas#${f.id}`}>
                  <span className={`atlas-status s-${KIND[f.status]}`}><span className="dot" />{f.status}</span>
                  <strong>{f.name}</strong>
                </Link>
              </li>
            ))}
          </ul>}
          <Link href="/atlas" className="btn btn-gold">Explore the world map <ArrowRight size={16} /></Link>
        </div>
        <div className="atlas-teaser-map">
          <SpinningGlobe shapes={data.shapes} markers={flashpoints.map((f) => ({ coord: f.coord, status: f.status }))} label="Globe showing the geography of PSF coverage" />
        </div>
      </div>
    </section>
  );
}
