import type { Metadata } from "next";
import Link from "next/link";
import { PORTAL_URL } from "@/lib/demo";
import { formatDate } from "@/lib/format";
import { person } from "@/mock/people";
import { CALLS } from "@/mock/research";
import { rPath, researchUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Calls for papers",
  description: "Open calls for papers from PSF Research — themes, scope, deadlines and guest editors.",
  alternates: { canonical: researchUrl("/calls") },
};

const TODAY = new Date("2026-10-08T00:00:00Z"); // demo reference date
const daysLeft = (iso: string) => Math.ceil((new Date(iso).getTime() - TODAY.getTime()) / 86400000);

export default function CallsPage() {
  return (
    <section className="container rs-page" aria-labelledby="calls-h">
      <header className="rs-head">
        <p className="rs-eyebrow">Calls for papers</p>
        <h1 id="calls-h">Write for the <em>next issue.</em></h1>
        <p>Themed calls with clear deadlines and named guest editors. Send a 300-word abstract first — we reply within two weeks.</p>
      </header>
      <ol className="calls" role="list">
        {CALLS.map((c) => {
          const d = daysLeft(c.abstractsDue);
          return (
            <li key={c.slug} id={c.slug} className="call">
              <div className="call-when">
                <span className="call-status">{c.status}</span>
                <strong>{d}</strong><span>days left</span>
                <div className="call-bar"><span style={{ width: `${Math.max(6, 100 - (d / 120) * 100)}%` }} /></div>
              </div>
              <div className="call-body">
                <p className="call-issue">{c.issue}</p>
                <h2>{c.title}</h2>
                <p className="call-scope">{c.scope}</p>
                <dl className="call-facts">
                  <div><dt>Abstracts due</dt><dd>{formatDate(c.abstractsDue)}</dd></div>
                  <div><dt>Full papers due</dt><dd>{formatDate(c.papersDue)}</dd></div>
                  <div><dt>Accepting</dt><dd>{c.types.join(", ")}</dd></div>
                  <div><dt>Guest editors</dt><dd>{c.guestEditors.map((g, i) => <span key={g}>{i > 0 && ", "}<Link href={rPath(`/scholars/${g}`)}>{person(g).name}</Link></span>)}</dd></div>
                </dl>
                <div className="call-cta">
                  <a href={`${PORTAL_URL}/submissions/new?type=research&call=${c.slug}`} className="btn btn-primary">Submit an abstract</a>
                  <Link href={rPath("/guidelines")}>Read the author guidelines →</Link>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
