import type { Metadata } from "next";
import Link from "next/link";
import { PORTAL_URL } from "@/lib/demo";
import { rPath, researchUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Author guidelines",
  description: "How to publish with PSF Research: the review process, article types and word limits, style, ethics and open access.",
  alternates: { canonical: researchUrl("/guidelines") },
};

const STAGES = [
  { t: "Submit", d: "Upload your manuscript in the PSF Portal. Choose the article type and research area, and suggest reviewers if you wish.", who: "You", time: "Day 0" },
  { t: "Editorial check", d: "A named editor checks scope, originality and anonymisation. Out-of-scope papers are returned with reasons — never silence.", who: "Editor", time: "Within 7 days" },
  { t: "Double-blind review", d: "Two or more subject experts — professors, senior fellows, practitioners — review without knowing who you are.", who: "Reviewers", time: "3–5 weeks" },
  { t: "Revise & resubmit", d: "You receive the reviews in one place, respond point by point, and resubmit. Every version is kept.", who: "You", time: "You set the pace" },
  { t: "Final approval", d: "Reviewers confirm the revisions; the managing editor and an admin give final approval before publication.", who: "Editors & admin", time: "1–2 weeks" },
  { t: "Publish", d: "Copy-editing, a DOI, a PDF, Google Scholar indexing — and a public profile that lists your paper.", who: "PSF", time: "Within 2 weeks" },
];

const TYPES = [
  ["Research paper", "6,000–9,000 words", "Original, evidence-based research with a clear question and method."],
  ["Policy brief", "1,500–3,000 words", "Short analysis ending in specific, actionable recommendations."],
  ["Emerging Scholars", "4,000–7,000 words", "For MPhil/PhD students and early-career researchers, with a senior mentor."],
];

const FAQ = [
  ["Do I need an academic affiliation?", "No. Practitioners, retired officers and independent researchers are welcome; reviewers judge the work, not the title."],
  ["Is there a fee?", "No. PSF Research charges no submission or publication fees, and papers are free to read."],
  ["Can I use AI tools?", "You may use AI tools for language editing. You must disclose any other use, and you remain responsible for every claim and citation. AI cannot be listed as an author."],
  ["Can I publish elsewhere first?", "Papers must be original and not under review elsewhere. Preprints on personal or institutional pages are fine — tell us in your cover note."],
  ["How do I track my submission?", "Your Portal dashboard shows each stage, reviewer comments and decisions in real time."],
];

export default function GuidelinesPage() {
  return (
    <section className="container rs-page" aria-labelledby="g-h">
      <header className="rs-head">
        <p className="rs-eyebrow">For authors</p>
        <h1 id="g-h">From draft to DOI, <em>step by step.</em></h1>
        <p>A transparent process, named editors, and decisions you can follow at every stage.</p>
        <div className="rs-head-cta">
          <a href={`${PORTAL_URL}/submissions/new?type=research`} className="btn btn-primary">Submit a paper</a>
          <Link href={rPath("/calls")} className="btn btn-outline">See open calls</Link>
        </div>
      </header>

      <section id="process" className="g-process" aria-labelledby="proc-h">
        <h2 id="proc-h" className="g-h2">The review process</h2>
        <ol role="list">
          {STAGES.map((s, i) => (
            <li key={s.t}>
              <span className="g-n">{i + 1}</span>
              <div>
                <h3>{s.t}</h3>
                <p>{s.d}</p>
                <span className="g-meta">{s.who} · {s.time}</span>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div className="g-grid">
        <section aria-labelledby="types-h">
          <h2 id="types-h" className="g-h2">Article types</h2>
          <table className="g-table">
            <thead><tr><th scope="col">Type</th><th scope="col">Length</th><th scope="col">What it is</th></tr></thead>
            <tbody>{TYPES.map(([a, b, c]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td><td>{c}</td></tr>)}</tbody>
          </table>
        </section>
        <section aria-labelledby="style-h">
          <h2 id="style-h" className="g-h2">Style &amp; format</h2>
          <ul className="g-list">
            <li><strong>British English</strong>, clear and jargon-light — write for an informed reader, not only specialists.</li>
            <li><strong>Chicago author-date</strong> referencing; link PSF articles where you cite them.</li>
            <li><strong>Abstract</strong> of up to 200 words and <strong>3 key findings</strong> in plain language.</li>
            <li><strong>Anonymise</strong> the manuscript — no names or self-identifying citations.</li>
            <li>Word or Google Docs files; figures as separate high-resolution images with sources.</li>
          </ul>
        </section>
        <section aria-labelledby="ethics-h">
          <h2 id="ethics-h" className="g-h2">Ethics &amp; integrity</h2>
          <ul className="g-list">
            <li>Declare funding and competing interests — they are printed with the paper.</li>
            <li>No classified or unlawfully obtained material. Sensitive OSINT is reviewed for harm before publication.</li>
            <li>Plagiarism checks on every submission. Corrections are public and dated.</li>
          </ul>
        </section>
        <section aria-labelledby="oa-h">
          <h2 id="oa-h" className="g-h2">Open access &amp; rights</h2>
          <ul className="g-list">
            <li>Free to read, no fees to publish.</li>
            <li>You keep copyright; PSF publishes under CC BY 4.0.</li>
            <li>Every paper gets a DOI and is indexed for Google Scholar.</li>
          </ul>
        </section>
      </div>

      <section className="g-faq" aria-labelledby="faq-h">
        <h2 id="faq-h" className="g-h2">Questions authors ask</h2>
        {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
      </section>
    </section>
  );
}
