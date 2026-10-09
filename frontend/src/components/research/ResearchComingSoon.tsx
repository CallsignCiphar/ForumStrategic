import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { siteUrl } from "@/lib/site";

const PORTAL = (process.env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:3002").replace(/\/+$/, "");

const FORMATS = [
  ["Research papers", "Original, evidence-based scholarship, double-blind peer reviewed by at least two independent reviewers."],
  ["Policy briefs", "Short, decision-ready analysis with clear recommendations, also peer reviewed."],
  ["Emerging Scholars", "A track for students and early-career researchers, with the same review standards."],
] as const;
const STEPS = [
  ["Submit", "Send your manuscript through the PSF Portal and confirm the author declaration."],
  ["Editorial check", "An editor checks scope, originality and readiness for review."],
  ["Double-blind review", "At least two independent reviewers assess the paper without knowing who wrote it."],
  ["Revise", "You respond to the reviewers' comments with a revised version."],
  ["Final approval", "A second editor — not the one who handled the paper — approves publication."],
] as const;
const FACTS = [
  ["You keep the copyright", "You grant PSF a licence to publish; the work stays yours."],
  ["Double-blind review", "Authors and reviewers never learn each other's identities."],
  ["Free to read", "Everything PSF Research publishes is free for readers."],
  ["Every step recorded", "Track your submission's stage and decisions in the Portal."],
] as const;

/**
 * research.forumstrategic.com while the journal is being set up (launch mode). Only true, working content:
 * the review process the Portal actually enforces, real sections, and live PSF analysis from the API.
 */
export async function ResearchComingSoon() {
  const [topics, latest] = await Promise.all([
    api.topics().catch(() => []),
    api.articles({ pageSize: 6, format: "Analysis" }).then((r) => r.items.filter((a) => a.status === "full").slice(0, 3)).catch(() => []),
  ]);
  const submit = `${PORTAL}/submissions/new?type=research`;
  return (
    <div className="rs-soon-page">
      <section className="rs-soon">
        <div className="container rs-soon-inner">
          <p className="rs-soon-eyebrow">PSF Research · opening soon</p>
          <h1>Peer-reviewed research on Pakistan’s security and strategy.</h1>
          <p className="rs-soon-lede">
            PSF Research will publish research papers and policy briefs on defence, geopolitics, national security and strategic history —
            free to read and easy to cite. The journal is in preparation. Contributors can prepare manuscripts through the PSF Portal after email verification and contributor approval.
          </p>
          <div className="rs-soon-actions">
            <a className="btn btn-gold btn-lg" href={submit}>Submit a paper</a>
            <a className="btn btn-ghost-light btn-lg" href={siteUrl("/contributor-agreement")}>Contributor Agreement</a>
          </div>
          <ul className="rs-soon-facts" role="list">
            {FACTS.map(([t, d]) => <li key={t}><strong>{t}</strong><span>{d}</span></li>)}
          </ul>
        </div>
      </section>

      <section className="rs-soon-sec">
        <div className="container rs-soon-wide">
          <h2>What we will publish</h2>
          <div className="rs-soon-formats">
            {FORMATS.map(([t, d], i) => <article key={t}><h3>{t}</h3><p>{d}</p><a href={`${PORTAL}/submissions/new?type=${["research", "brief", "scholars"][i]}`}>Start a submission →</a></article>)}
          </div>
        </div>
      </section>

      <section className="rs-soon-sec alt">
        <div className="container rs-soon-wide">
          <h2>How review works</h2>
          <p className="rs-soon-sub">Every step is enforced by the PSF Portal and recorded — no paper skips review, and the editor who handles a paper can’t also approve it.</p>
          <ol className="rs-soon-steps" role="list">
            {STEPS.map(([t, d], i) => <li key={t}><span>{i + 1}</span><div><strong>{t}</strong><p>{d}</p></div></li>)}
          </ol>
        </div>
      </section>

      {topics.length > 0 && (
        <section className="rs-soon-sec">
          <div className="container rs-soon-wide">
            <h2>Research areas</h2>
            <div className="rs-soon-areas">
              {topics.map((t) => (
                <div key={t.slug}>
                  <h3><a href={siteUrl(`/topics/${t.slug}`)}>{t.name}</a></h3>
                  <p>{t.subtopics.map((s) => s.name).join(" · ")}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {latest.length > 0 && (
        <section className="rs-soon-sec alt">
          <div className="container rs-soon-wide">
            <div className="rs-soon-head"><h2>Latest analysis from PSF</h2><a href={siteUrl("/latest")}>All articles →</a></div>
            <div className="rs-soon-latest">
              {latest.map((a) => (
                <a key={a.slug} href={siteUrl(`/articles/${a.slug}`)} className="rs-soon-card">
                  <span className={`rs-soon-img img-box${a.image ? "" : " ph"}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {a.image && <img src={a.image.url} alt="" loading="lazy" />}
                  </span>
                  <span className="rs-soon-kicker">{a.topic.subtopic?.name ?? a.topic.name} · {a.format}</span>
                  <strong>{a.title}</strong>
                  <span className="rs-soon-meta">{a.author.name} · {formatDate(a.publishedAt)}</span>
                </a>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="rs-soon-cta">
        <div className="container rs-soon-wide">
          <div><h2>Have research on Pakistan’s security?</h2><p>Create a PSF account, verify your email and apply to contribute. Approved contributors can submit manuscripts and follow the editorial process in the Portal.</p></div>
          <div className="rs-soon-actions"><a className="btn btn-gold btn-lg" href={submit}>Submit a paper</a><a className="btn btn-ghost-light btn-lg" href={siteUrl("/editorial-policy")}>Editorial Policy</a></div>
        </div>
      </section>
    </div>
  );
}
