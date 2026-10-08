import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckIcon } from "@/components/Icons";
import { PageHero } from "@/components/PageParts";
import { PORTAL_URL } from "@/lib/demo";
import { SHOW_PREVIEW } from "@/lib/site";

export const metadata: Metadata = {
  title: "Write for PSF",
  description: "Publish research papers, policy briefs and analysis with Pakistan Strategic Forum — reviewed by senior academics.",
  alternates: { canonical: "/write" },
};

const TRACKS = [
  { name: "Research papers", time: "6–10 weeks", text: "Original research, double-blind peer review by two senior reviewers, published with a DOI and citation formats.", for: "Researchers and academics" },
  { name: "Policy briefs", time: "3–5 weeks", text: "Short, evidence-based recommendations for decision-makers, reviewed by subject experts.", for: "Analysts and practitioners" },
  { name: "Emerging Scholars", time: "8–12 weeks", text: "For students: you are paired with a mentor-reviewer who guides your paper to publication.", for: "MPhil, MS and PhD students" },
  { name: "Analysis & commentary", time: "1–2 weeks", text: "Timely analysis on defence and strategic affairs, reviewed by the editorial desk.", for: "Writers and journalists" },
];

export default function WritePage() {
  return (
    <>
      <PageHero crumbs={[{ name: "Home", href: "/" }, { name: "Write for PSF", href: "/write" }]} eyebrow="Contribute" title="Your research," accent="seriously read."
        lede="Write for Pakistan's forum on defence and strategic affairs. Get rigorous feedback, a citable record and readers who matter.">
        <div className="hero-ctas">
          <a href={`${PORTAL_URL}/apply`} className="btn btn-gold btn-lg">Apply to contribute</a>
          <a href={`${PORTAL_URL}/login`} className="btn btn-light btn-lg">Sign in to PSF Portal</a>
        </div>
      </PageHero>
      <div className="container page-body">
        <section className="track-grid" data-reveal aria-label="Ways to publish">
          {TRACKS.map((t, i) => (
            <article key={t.name} className="track-card" data-reveal-item>
              <span className="track-num">{String(i + 1).padStart(2, "0")}</span>
              <h2>{t.name}</h2>
              <p>{t.text}</p>
              <dl><div><dt>For</dt><dd>{t.for}</dd></div><div><dt>Typical time</dt><dd>{t.time}</dd></div></dl>
            </article>
          ))}
        </section>

        <section className="journey" data-reveal>
          <h2 className="entity-h">From draft to published</h2>
          <ol className="journey-steps" role="list">
            {["Write in PSF Portal, with templates, citations and autosave.", "Submit — an editor screens your work within a week.", "Two senior reviewers give line-by-line feedback.", "Revise and resubmit; see every round side by side.", "Approved work is fact-checked, edited and published.", "Share your paper, cite it, and track its readers."].map((s, i) => (
              <li key={s} data-reveal-item><span className="journey-dot">{i + 1}</span><p>{s}</p></li>
            ))}
          </ol>
        </section>

        <section className="perks" data-reveal>
          {["Peer review by senior academics", "Citable DOI and Google Scholar indexing", "Publication certificate for your CV", "Author page and readership dashboard", "Mentorship on the Emerging Scholars track", "Free to read — no paywall on your work"].map((p) => (
            <p key={p} data-reveal-item><CheckIcon size={20} /> {p}</p>
          ))}
        </section>

        <section className="cta-band" data-reveal>
          <div data-reveal-item>
            <p className="cta-eyebrow">Ready when you are</p>
            <h2>Start your first submission today.</h2>
            <p>Applications are reviewed by the editorial desk. You can save drafts while we verify your profile.</p>
          </div>
          <div className="cta-actions" data-reveal-item>
            <a href={`${PORTAL_URL}/apply`} className="btn btn-gold btn-lg arrow-link">Apply to contribute <ArrowRight /></a>
            {SHOW_PREVIEW && <Link href="/editorial-board" className="btn btn-light btn-lg">Meet the board</Link>}
          </div>
        </section>
      </div>
    </>
  );
}
