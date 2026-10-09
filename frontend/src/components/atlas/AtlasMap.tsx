"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { AtlasData, AtlasFlash, AtlasPlace, AtlasStory } from "@/lib/atlas";
import { Globe, type GlobeHandle } from "./Globe";
import "./atlas.css";

type Sel = { kind: "flash" | "place"; id: string } | null;

const STATUS_KEY = { "Active conflict": "active", "High tension": "high", Watch: "watch" } as const;
const SEVERITY = { "Active conflict": 0, "High tension": 1, Watch: 2 } as const;
const fmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** The Atlas: a rotatable globe of conflicts and tensions, PSF coverage, and the links between them. */
export function AtlasMap({ data }: { data: AtlasData }) {
  const { places, flashpoints, labels, regions, shapes } = data;
  const globe = useRef<GlobeHandle>(null);
  const [region, setRegion] = useState<string>("world");
  const [showFlash, setShowFlash] = useState(true);
  const [showCover, setShowCover] = useState(true);
  const [sel, setSel] = useState<Sel>(null);

  const goRegion = (id: string) => {
    const r = regions.find((x) => x.id === id)!;
    setRegion(id);
    setSel(null);
    globe.current?.flyTo(r.center, r.zoom);
  };
  const selectFlash = (f: AtlasFlash) => {
    if (sel?.kind === "flash" && sel.id === f.id) { setSel(null); return; }
    setSel({ kind: "flash", id: f.id });
    setRegion(f.region);
    globe.current?.flyTo(f.coord, f.region === "south-asia" ? 3.6 : 2.8);
  };
  const selectPlace = (p: AtlasPlace) => {
    if (sel?.kind === "place" && sel.id === p.id) { setSel(null); return; }
    setSel({ kind: "place", id: p.id });
    globe.current?.flyTo(p.coord, 3.8);
  };

  // Deep links: /atlas#loc-kashmir, /atlas?region=middle-east, /atlas?layer=coverage
  useEffect(() => {
    const apply = () => {
      const q = new URLSearchParams(location.search);
      const f = flashpoints.find((x) => x.id === decodeURIComponent(location.hash.slice(1)));
      if (f) selectFlash(f);
      else if (q.get("layer") === "coverage") { setShowFlash(false); goRegion("south-asia"); }
      else if (q.get("region") && regions.some((r) => r.id === q.get("region"))) goRegion(q.get("region")!);
    };
    const t = setTimeout(apply, 350);
    window.addEventListener("hashchange", apply);
    return () => { clearTimeout(t); window.removeEventListener("hashchange", apply); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const flash = sel?.kind === "flash" ? flashpoints.find((f) => f.id === sel.id) : undefined;
  const place = sel?.kind === "place" ? places.find((p) => p.id === sel.id) : undefined;
  const listed = useMemo(
    () => flashpoints.filter((f) => region === "world" || f.region === region).sort((a, b) => SEVERITY[a.status] - SEVERITY[b.status]),
    [flashpoints, region],
  );

  return (
    <div className="atlas">
      <div className="atlas-bar">
        <div className="atlas-regions" role="group" aria-label="Fly to region">
          {regions.map((r) => (
            <button key={r.id} type="button" aria-pressed={region === r.id} onClick={() => goRegion(r.id)}>{r.name}</button>
          ))}
        </div>
        <div className="atlas-layers" role="group" aria-label="Map layers">
          <button type="button" aria-pressed={showFlash} onClick={() => setShowFlash((v) => !v)}><span className="lk lk-flash" />Conflicts &amp; tensions</button>
          <button type="button" aria-pressed={showCover} onClick={() => setShowCover((v) => !v)}><span className="lk lk-cover" />PSF coverage</button>
        </div>
      </div>

      <div className="atlas-main">
        <div className="atlas-stage">
          <Globe ref={globe} shapes={shapes} places={places} flashpoints={flashpoints} labels={labels} showFlash={showFlash} showCover={showCover}
            selFlash={flash} selPlace={place} region={region} onFlash={selectFlash} onPlace={selectPlace} initial={{ lon: 62, lat: 18, zoom: 1 }} />
          <div className="atlas-legend-map" aria-hidden="true">
            <span className="atlas-status s-active"><span className="dot" />Active conflict</span>
            <span className="atlas-status s-high"><span className="dot" />High tension</span>
            <span className="atlas-status s-watch"><span className="dot" />Watch</span>
            <span className="atlas-status s-cover"><span className="dot" />PSF coverage</span>
          </div>
        </div>

        <aside className="atlas-panel" aria-live="polite" aria-label="Map details">
          {flash ? <FlashPanel f={flash} onBack={() => setSel(null)} />
            : place ? <PlacePanel p={place} onBack={() => setSel(null)} />
            : <Overview list={listed} regionName={regions.find((r) => r.id === region)!.name} places={places} onFlash={selectFlash} onPlace={selectPlace} />}
        </aside>
      </div>
    </div>
  );
}

function Status({ s }: { s: AtlasFlash["status"] }) {
  return <span className={`atlas-status s-${STATUS_KEY[s]}`}><span className="dot" />{s}</span>;
}

function Overview({ list, regionName, places, onFlash, onPlace }: { list: AtlasFlash[]; regionName: string; places: AtlasPlace[]; onFlash: (f: AtlasFlash) => void; onPlace: (p: AtlasPlace) => void }) {
  const count = (s: AtlasFlash["status"]) => list.filter((f) => f.status === s).length;
  const top = places.filter((p) => p.stories.length).sort((a, b) => b.stories.length - a.stories.length).slice(0, 4);
  return (
    <div className="ap-body ap-in" key={regionName}>
      <p className="ap-kicker">{regionName}{list.length > 0 ? ` · ${list.length} flashpoints` : " · PSF coverage"}</p>
      {list.length > 0 && <div className="ap-counts">
        <span className="c-active"><strong>{count("Active conflict")}</strong>Active</span>
        <span className="c-high"><strong>{count("High tension")}</strong>High tension</span>
        <span className="c-watch"><strong>{count("Watch")}</strong>Watch</span>
      </div>}
      <ul role="list" className="ap-flash">
        {list.map((f) => (
          <li key={f.id}>
            <button type="button" onClick={() => onFlash(f)}>
              <Status s={f.status} />
              <strong>{f.name}</strong>
              <span>{f.stories.length ? `${f.stories.length} related PSF ${f.stories.length === 1 ? "story" : "stories"}` : f.parties}</span>
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="ap-empty">Select a location on the map or choose from our coverage below.</li>}
      </ul>
      <p className="ap-kicker">Most covered by PSF</p>
      <ul role="list" className="ap-places">
        {top.map((p) => (
          <li key={p.id}><button type="button" onClick={() => onPlace(p)}><span>{p.stories.length}</span>{p.name}</button></li>
        ))}
      </ul>
      <p className="ap-note">{list.length ? "Status levels are editorial assessments. Consult the linked reporting for context and publication dates." : "Coverage reflects the publication dates of the linked articles."}</p>
    </div>
  );
}

function FlashPanel({ f, onBack }: { f: AtlasFlash; onBack: () => void }) {
  return (
    <div className="ap-body ap-in" key={f.id}>
      <button type="button" className="ap-back" onClick={onBack}>← All flashpoints</button>
      <Status s={f.status} />
      <h2 className="ap-title">{f.name}</h2>
      <p className="ap-parties">{f.parties}</p>
      <p className="ap-summary">{f.summary}</p>
      <ol className="ap-mile" role="list">
        {f.milestones.map((m) => <li key={m.date + m.text}><time>{m.date}</time><span>{m.text}</span></li>)}
      </ol>
      <p className="ap-why"><strong>Why it matters for Pakistan.</strong> {f.whyItMatters}</p>
      {f.tracker && <Link href={`/trackers/${f.tracker.slug}`} className="ap-tracker"><span className="live" />Follow the tracker: {f.tracker.title} →</Link>}
      <p className="ap-kicker">Related PSF coverage</p>
      {f.stories.length ? <Stories stories={f.stories} /> : <p className="ap-empty">We haven’t covered this yet. <Link href="/write">Pitch a story →</Link></p>}
    </div>
  );
}

function PlacePanel({ p, onBack }: { p: AtlasPlace; onBack: () => void }) {
  return (
    <div className="ap-body ap-in" key={p.id}>
      <button type="button" className="ap-back" onClick={onBack}>← Overview</button>
      <p className="ap-kicker">{p.theatre}</p>
      <h2 className="ap-title">{p.name}</h2>
      <p className="ap-parties">{p.stories.length} {p.stories.length === 1 ? "story" : "stories"} from here</p>
      <Stories stories={p.stories} />
    </div>
  );
}

function Stories({ stories }: { stories: AtlasStory[] }) {
  return (
    <ol className="ap-stories" role="list">
      {[...stories].sort((a, b) => b.date.localeCompare(a.date)).map((s) => (
        <li key={s.slug}>
          <Link href={`/articles/${s.slug}`}>
            <span className="ap-thumb">{s.image ? <Image src={s.image} alt="" fill sizes="64px" /> : <span>{s.format[0]}</span>}</span>
            <span>
              <em>{s.topic}</em>
              <strong>{s.title}</strong>
              <time dateTime={s.date}>{fmt.format(new Date(s.date))}</time>
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
