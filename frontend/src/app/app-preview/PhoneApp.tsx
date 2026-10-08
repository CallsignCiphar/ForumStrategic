"use client";

import { useEffect, useState } from "react";

type Story = { slug: string; title: string; summary: string; topic: string; format: string; date: string; image: string | null; author: string; minutes: number };
type Flash = { id: string; name: string; short: string; status: string; region: string; summary: string; why: string; milestones: { date: string; text: string }[] };
type Paper = { slug: string; title: string; type: string; authors: string; area: string; findings: string[]; abstract: string; issue: string; reads: number; image: string | null };
type Tracker = { slug: string; title: string; status: string; summary: string; updates: number; facts: { label: string; value: string }[] };
export type AppData = { lead: Story; latest: Story[]; flashpoints: Flash[]; papers: Paper[]; trackers: Tracker[] };

type Tab = "today" | "atlas" | "research" | "you";
type View = { kind: "story"; s: Story } | { kind: "flash"; f: Flash } | { kind: "paper"; p: Paper } | { kind: "tracker"; t: Tracker } | null;

const fmt = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(new Date(iso));
const SEV: Record<string, string> = { "Active conflict": "active", "High tension": "high", Watch: "watch" };
const ORDER: Record<string, number> = { "Active conflict": 0, "High tension": 1, Watch: 2 };

/** A working mobile-app prototype inside an iPhone frame. */
export function PhoneApp({ data }: { data: AppData }) {
  const [tab, setTab] = useState<Tab>("today");
  const [view, setView] = useState<View>(null);
  const [saved, setSaved] = useState<string[]>(["narrative-resilience-information-operations"]);
  const [following, setFollowing] = useState<string[]>(["loc-kashmir", "militancy-and-the-afghan-border"]);

  // ?screen=atlas|research|you|story|flash|paper — deep links for screenshots and walkthroughs.
  useEffect(() => {
    const q = new URLSearchParams(location.search).get("screen");
    if (q === "atlas" || q === "research" || q === "you") setTab(q);
    if (q === "story") setView({ kind: "story", s: data.lead });
    if (q === "flash") { setTab("atlas"); setView({ kind: "flash", f: data.flashpoints.find((f) => f.id === "loc-kashmir") ?? data.flashpoints[0] }); }
    if (q === "paper") { setTab("research"); setView({ kind: "paper", p: data.papers[0] }); }
  }, [data]);

  const toggle = (list: string[], set: (v: string[]) => void, id: string) => set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  return (
    <div className="iphone" aria-label="PSF app on iPhone">
      <div className="iphone-btn b1" /><div className="iphone-btn b2" /><div className="iphone-btn b3" /><div className="iphone-btn b4" />
      <div className="iphone-screen">
        <div className="island" aria-hidden="true" />
        <div className="status" aria-hidden="true"><span>9:41</span><span className="status-r"><i className="sig" /><i className="wifi" /><i className="bat" /></span></div>

        <div className="app-body" data-pushed={!!view}>
          <div className="app-tabview" key={tab}>
            {tab === "today" && <Today data={data} open={setView} />}
            {tab === "atlas" && <Atlas data={data} open={setView} following={following} />}
            {tab === "research" && <Research data={data} open={setView} saved={saved} />}
            {tab === "you" && <You data={data} saved={saved} following={following} open={setView} />}
          </div>
        </div>

        {view && (
          <div className="app-push" key={view.kind + ("s" in view ? view.s.slug : "f" in view ? view.f.id : "p" in view ? view.p.slug : view.t.slug)}>
            <button type="button" className="app-back" onClick={() => setView(null)}>‹ Back</button>
            {view.kind === "story" && <StoryView s={view.s} saved={saved.includes(view.s.slug)} onSave={() => toggle(saved, setSaved, view.s.slug)} />}
            {view.kind === "flash" && <FlashView f={view.f} following={following.includes(view.f.id)} onFollow={() => toggle(following, setFollowing, view.f.id)} />}
            {view.kind === "paper" && <PaperView p={view.p} saved={saved.includes(view.p.slug)} onSave={() => toggle(saved, setSaved, view.p.slug)} />}
            {view.kind === "tracker" && <TrackerView t={view.t} following={following.includes(view.t.slug)} onFollow={() => toggle(following, setFollowing, view.t.slug)} />}
          </div>
        )}

        <nav className="tabbar" aria-label="App sections">
          {([["today", "Today", "M3 11 12 4l9 7v9H3z"], ["atlas", "Atlas", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-9 9h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"], ["research", "Research", "M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5"], ["you", "You", "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 9a8 8 0 0 1 16 0"]] as const).map(([k, l, d]) => (
            <button key={k} type="button" aria-pressed={tab === k && !view} onClick={() => { setView(null); setTab(k); }}>
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
              <span>{l}</span>
            </button>
          ))}
        </nav>
        <div className="home-ind" aria-hidden="true" />
      </div>
    </div>
  );
}

function Header({ title, sub }: { title: string; sub?: string }) {
  return <header className="app-h"><p>{sub}</p><h1>{title}</h1></header>;
}

function Today({ data, open }: { data: AppData; open: (v: View) => void }) {
  const hot = [...data.flashpoints].sort((a, b) => ORDER[a.status] - ORDER[b.status]).slice(0, 4);
  return (
    <>
      <Header sub={new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" }).format(new Date())} title="Today" />
      <button type="button" className="lead" onClick={() => open({ kind: "story", s: data.lead })}>
        {data.lead.image && <img src={data.lead.image} alt="" />}
        <span className="lead-grad" />
        <span className="lead-txt"><em>{data.lead.topic}</em><strong>{data.lead.title}</strong><small>{data.lead.minutes} min read</small></span>
      </button>
      <p className="app-sec">Flashpoints right now</p>
      <div className="chips-row">
        {hot.map((f) => <button key={f.id} type="button" className={`fchip s-${SEV[f.status]}`} onClick={() => open({ kind: "flash", f })}><i />{f.short}</button>)}
      </div>
      <p className="app-sec">Live trackers</p>
      <div className="trk-row">
        {data.trackers.map((t) => (
          <button key={t.slug} type="button" className="trk-card" onClick={() => open({ kind: "tracker", t })}>
            <span className={`tst t-${t.status.toLowerCase()}`}>{t.status}</span><strong>{t.title}</strong><small>{t.updates} updates</small>
          </button>
        ))}
      </div>
      <p className="app-sec">Latest</p>
      <ul className="list">
        {data.latest.slice(0, 7).map((s) => (
          <li key={s.slug}><button type="button" onClick={() => open({ kind: "story", s })}>
            <span><em>{s.topic}</em><strong>{s.title}</strong><small>{fmt(s.date)} · {s.minutes} min</small></span>
            {s.image && <img src={s.image} alt="" />}
          </button></li>
        ))}
      </ul>
    </>
  );
}

function Atlas({ data, open, following }: { data: AppData; open: (v: View) => void; following: string[] }) {
  const [filter, setFilter] = useState<string>("All");
  const list = [...data.flashpoints].filter((f) => filter === "All" || f.status === filter).sort((a, b) => ORDER[a.status] - ORDER[b.status]);
  return (
    <>
      <Header sub="The PSF Atlas" title="Flashpoints" />
      <div className="globe-card"><img src="/atlas/preview.svg" alt="Globe showing flashpoints around the world" /></div>
      <div className="seg-row">{["All", "Active conflict", "High tension", "Watch"].map((s) => <button key={s} type="button" aria-pressed={filter === s} onClick={() => setFilter(s)}>{s === "Active conflict" ? "Active" : s}</button>)}</div>
      <ul className="list">
        {list.map((f) => (
          <li key={f.id}><button type="button" onClick={() => open({ kind: "flash", f })}>
            <span><em className={`sev s-${SEV[f.status]}`}><i />{f.status}</em><strong>{f.name}</strong><small>{following.includes(f.id) ? "Following · " : ""}{f.region.replace("-", " ")}</small></span>
            <b className="chev">›</b>
          </button></li>
        ))}
      </ul>
    </>
  );
}

function Research({ data, open, saved }: { data: AppData; open: (v: View) => void; saved: string[] }) {
  return (
    <>
      <Header sub="Peer-reviewed · free to read" title="Research" />
      <div className="search-pill">⌕ Search papers, authors, DOIs</div>
      <p className="app-sec">Latest papers</p>
      <ul className="list">
        {data.papers.map((p) => (
          <li key={p.slug}><button type="button" onClick={() => open({ kind: "paper", p })}>
            <span><em className="ptype">{p.type}</em><strong>{p.title}</strong><small>{p.authors} · {p.area}{saved.includes(p.slug) ? " · Saved" : ""}</small></span>
            <b className="chev">›</b>
          </button></li>
        ))}
      </ul>
    </>
  );
}

function You({ data, saved, following, open }: { data: AppData; saved: string[]; following: string[]; open: (v: View) => void }) {
  const [alerts, setAlerts] = useState({ breaking: true, trackers: true, research: false, digest: true });
  const savedPapers = data.papers.filter((p) => saved.includes(p.slug));
  return (
    <>
      <Header sub="Signed in as Amna Sheikh" title="You" />
      <p className="app-sec">Following</p>
      <div className="chips-row wrap">
        {data.flashpoints.filter((f) => following.includes(f.id)).map((f) => <button key={f.id} type="button" className={`fchip s-${SEV[f.status]}`} onClick={() => open({ kind: "flash", f })}><i />{f.short}</button>)}
        {data.trackers.filter((t) => following.includes(t.slug)).map((t) => <button key={t.slug} type="button" className="fchip" onClick={() => open({ kind: "tracker", t })}>{t.title}</button>)}
      </div>
      <p className="app-sec">Saved for later</p>
      <ul className="list">{savedPapers.map((p) => <li key={p.slug}><button type="button" onClick={() => open({ kind: "paper", p })}><span><em className="ptype">{p.type}</em><strong>{p.title}</strong><small>Available offline</small></span><b className="chev">›</b></button></li>)}</ul>
      <p className="app-sec">Alerts</p>
      <ul className="toggles">
        {([["breaking", "Breaking developments"], ["trackers", "Tracker updates"], ["research", "New research in my areas"], ["digest", "Morning briefing (7:00)"]] as const).map(([k, l]) => (
          <li key={k}><span>{l}</span><button type="button" role="switch" aria-checked={alerts[k]} onClick={() => setAlerts((a) => ({ ...a, [k]: !a[k] }))}><i /></button></li>
        ))}
      </ul>
    </>
  );
}

function StoryView({ s, saved, onSave }: { s: Story; saved: boolean; onSave: () => void }) {
  const [paras, setParas] = useState<string[] | null>(null);
  useEffect(() => {
    fetch(`/api/v1/articles/${s.slug}`).then((r) => r.json()).then((d) => setParas((d.blocks ?? []).filter((b: { type: string }) => b.type === "paragraph").slice(0, 8).map((b: { text: string }) => b.text))).catch(() => setParas([]));
  }, [s.slug]);
  return (
    <article className="reader">
      {s.image && <img className="reader-img" src={s.image} alt="" />}
      <p className="reader-k">{s.topic} · {s.format}</p>
      <h1>{s.title}</h1>
      <p className="reader-meta">{s.author} · {fmt(s.date)} · {s.minutes} min read</p>
      <div className="reader-actions"><button type="button" aria-pressed={saved} onClick={onSave}>{saved ? "★ Saved" : "☆ Save"}</button><button type="button">↗ Share</button><button type="button">Aa</button></div>
      <p className="reader-dek">{s.summary}</p>
      {paras === null ? <p className="muted-s">Loading…</p> : paras.map((p, i) => <p key={i}>{p}</p>)}
    </article>
  );
}

function FlashView({ f, following, onFollow }: { f: Flash; following: boolean; onFollow: () => void }) {
  return (
    <article className="reader">
      <p className={`sev big s-${SEV[f.status]}`}><i />{f.status}</p>
      <h1>{f.name}</h1>
      <button type="button" className={`follow${following ? " on" : ""}`} onClick={onFollow}>{following ? "✓ Following — alerts on" : "+ Follow this flashpoint"}</button>
      <p className="reader-dek">{f.summary}</p>
      <ol className="mile">{f.milestones.map((m) => <li key={m.date + m.text}><time>{m.date}</time><span>{m.text}</span></li>)}</ol>
      <div className="why"><strong>Why it matters for Pakistan</strong><p>{f.why}</p></div>
    </article>
  );
}

function PaperView({ p, saved, onSave }: { p: Paper; saved: boolean; onSave: () => void }) {
  return (
    <article className="reader">
      <p className="reader-k">{p.type} · {p.issue}</p>
      <h1>{p.title}</h1>
      <p className="reader-meta">{p.authors}</p>
      <p className="badge-rev">✓ Peer-reviewed · double-blind</p>
      <div className="reader-actions"><button type="button" aria-pressed={saved} onClick={onSave}>{saved ? "★ Saved offline" : "☆ Save offline"}</button><button type="button">❝ Cite</button><button type="button">PDF</button></div>
      <div className="why"><strong>Key findings</strong><ol>{p.findings.map((k) => <li key={k}>{k}</li>)}</ol></div>
      <p className="reader-dek">{p.abstract}</p>
    </article>
  );
}

function TrackerView({ t, following, onFollow }: { t: Tracker; following: boolean; onFollow: () => void }) {
  return (
    <article className="reader">
      <p className={`tst big t-${t.status.toLowerCase()}`}>{t.status} story</p>
      <h1>{t.title}</h1>
      <button type="button" className={`follow${following ? " on" : ""}`} onClick={onFollow}>{following ? "✓ Following — alerts on" : "+ Follow this tracker"}</button>
      <p className="reader-dek">{t.summary}</p>
      <div className="facts">{t.facts.map((k) => <div key={k.label}><strong>{k.value}</strong><span>{k.label}</span></div>)}</div>
    </article>
  );
}
