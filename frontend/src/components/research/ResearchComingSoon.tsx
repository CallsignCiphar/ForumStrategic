import Link from "next/link";
import { siteUrl } from "@/lib/site";

const PORTAL = (process.env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:3002").replace(/\/+$/, "");

/** research.forumstrategic.com while the journal is being set up (launch mode). Only true, working content. */
export function ResearchComingSoon() {
  const steps = [
    ["Submit", "Send your manuscript through the PSF Portal and confirm the author declaration."],
    ["Editorial check", "An editor checks scope, originality and readiness for review."],
    ["Double-blind review", "At least two independent reviewers assess the paper without knowing who wrote it."],
    ["Revise", "You respond to the reviewers' comments with a revised version."],
    ["Final approval", "A second editor — not the one who handled the paper — approves publication."],
  ];
  return (
    <section className="rs-soon">
      <div className="container rs-soon-inner">
        <p className="rs-soon-eyebrow">PSF Research · opening soon</p>
        <h1>Peer-reviewed research on Pakistan’s security and strategy.</h1>
        <p className="rs-soon-lede">
          PSF Research will publish research papers and policy briefs on defence, geopolitics, national security and strategic history —
          free to read and easy to cite. We are setting up the journal now, and <strong>submissions are already open</strong>.
        </p>
        <div className="rs-soon-actions">
          <a className="btn btn-gold btn-lg" href={`${PORTAL}/submissions/new?type=research`}>Submit a paper</a>
          <a className="btn btn-light btn-lg" href={siteUrl("/contributor-agreement")}>Contributor Agreement</a>
        </div>
        <ol className="rs-soon-steps" role="list">
          {steps.map(([t, d], i) => (
            <li key={t}><span>{i + 1}</span><div><strong>{t}</strong><p>{d}</p></div></li>
          ))}
        </ol>
        <p className="rs-soon-foot">
          How we review and publish: <a href={siteUrl("/editorial-policy")}>Editorial Policy</a> · Meanwhile, read the latest analysis on{" "}
          <Link href={siteUrl("/")}>forumstrategic.com</Link>.
        </p>
      </div>
    </section>
  );
}
