import type { Metadata } from "next";
import { api } from "@/lib/api";
import { liveFlashpoints } from "@/lib/atlas";
import { loadResearch } from "@/lib/research-load";
import { TRACKERS } from "@/mock/trackers";
import { PhoneApp, type AppData } from "./PhoneApp";
import "./phone.css";
import { previewOnly } from "@/lib/preview";

export const metadata: Metadata = { title: "PSF app", robots: { index: false, follow: false } };
export const revalidate = 120;

/** The PSF mobile app, previewed in a phone frame — fed by the same API and content as the website. */
export default async function AppPreview() {
  previewOnly();
  const [feed, flash, research, latest] = await Promise.all([api.home(), liveFlashpoints(), loadResearch(), api.articles({ pageSize: 12 })]);
  const s = (a: typeof feed.lead) => ({ slug: a.slug, title: a.title, summary: a.summary, topic: a.topic.subtopic?.name ?? a.topic.name, format: a.format, date: a.publishedAt, image: a.image?.url ?? null, author: a.author.name, minutes: a.readingMinutes });
  const data: AppData = {
    lead: s(feed.lead),
    latest: latest.items.filter((a) => a.slug !== feed.lead.slug).map(s),
    flashpoints: flash.map((f) => ({ id: f.id, name: f.name, short: f.short, status: f.status, region: f.region, summary: f.summary, why: f.whyItMatters, milestones: f.milestones })),
    papers: research.cards.map((p) => ({ slug: p.slug, title: p.title, type: p.type, authors: p.authors.map((a) => a.name).join(", "), area: p.area.subName, findings: p.keyFindings, abstract: p.abstract, issue: p.issue.label, reads: p.metrics.views, image: p.image })),
    trackers: TRACKERS.map((t) => ({ slug: t.slug, title: t.title, status: t.status, summary: t.summary, updates: t.entries.length, facts: t.keyFacts })),
  };
  return (
    <div className="ap-page">
      <section className="ap-copy">
        <p className="ap-eyebrow">PSF for iPhone and Android</p>
        <h1>Pakistan’s strategic picture, <em>in your pocket.</em></h1>
        <p className="ap-lede">The same reporting, research and live Atlas as the website — built for the commute, the briefing room and the moment news breaks.</p>
        <ul className="ap-points">
          <li><strong>Today</strong> — the lead story, live trackers and what changed overnight.</li>
          <li><strong>Atlas</strong> — every flashpoint, rated by severity, with why it matters for Pakistan.</li>
          <li><strong>Research</strong> — peer-reviewed papers with key findings up front, saved for offline reading.</li>
          <li><strong>Alerts</strong> — follow a tracker or a region and hear the moment it moves.</li>
        </ul>
        <div className="ap-stores" aria-label="Download"><span>Download on the App Store</span><span>Get it on Google Play</span></div>
      </section>
      <PhoneApp data={data} />
    </div>
  );
}
