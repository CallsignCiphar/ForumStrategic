import {currentPolicy} from "@/lib/page-content";
import { CookieSettingsButton } from "@/components/CookieConsent";
import Link from "next/link";
import { Fragment,type ReactNode } from "react";
import { PageHero } from "@/components/PageParts";
import { JsonLd } from "@/components/JsonLd";
import { POLICIES, type Policy, type PolicyBlock } from "@/lib/policies";
import { breadcrumbSchema, graph } from "@/lib/schema";
import { siteUrl } from "@/lib/site";
import { PolicyToc } from "./PolicyToc";
import "./policy.css";

/** Inline markup: **bold** and [text](href). Content is our own, but nothing is injected as raw HTML. */
function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g);
  return (
    <>
      {parts.map((p, i) => {
        const b = p.match(/^\*\*([^*]+)\*\*$/);
        if (b) return <strong key={i}>{b[1]}</strong>;
        const l = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (l) return l[2].startsWith("/") ? <Link key={i} href={l[2]}>{l[1]}</Link> : <a key={i} href={l[2]}>{l[1]}</a>;
        return <Fragment key={i}>{p}</Fragment>;
      })}
    </>
  );
}

export function PolicyBlockView({ b }: { b: PolicyBlock }) {
  if (typeof b === "string") return <p><Inline text={b} /></p>;
  if ("list" in b) return <ul className="pol-list">{b.list.map((x) => <li key={x}><Inline text={x} /></li>)}</ul>;
  if ("note" in b) return <p className="pol-note"><Inline text={b.note} /></p>;
  return (
    <div className="pol-table" role="region" aria-label="Table" tabIndex={0}>
      <table>
        <thead><tr>{b.table.head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>{b.table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => (j === 0 ? <th key={j} scope="row"><Inline text={c} /></th> : <td key={j} data-label={b.table.head[j]}><Inline text={c} /></td>))}</tr>)}</tbody>
      </table>
    </div>
  );
}

const fmt = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const words = (p: Policy) => JSON.stringify(p.sections).split(/\s+/).length;

export async function PolicyView({ policy: baseline,additional=[] }: { policy: Policy;additional?:{id:string;label:string;content:ReactNode}[] }) {
  const p=await currentPolicy(baseline.slug);
  const crumbs = [{ name: "Home", href: "/" }, { name: p.title, href: `/${p.slug}` }];
  const others = POLICIES.filter((x) => x.slug !== p.slug);
  return (
    <>
      <PageHero crumbs={crumbs} eyebrow={p.kicker} title={p.title} lede={p.summary}>
        <dl className="pol-meta">
          <div><dt>Effective</dt><dd><time dateTime={p.effective}>{fmt(p.effective)}</time></dd></div>
          <div><dt>Last updated</dt><dd><time dateTime={p.updated}>{fmt(p.updated)}</time></dd></div>
          <div><dt>Reading time</dt><dd>{Math.max(2, Math.round(words(p) / 220))} min</dd></div>
        </dl>
      </PageHero>

      <div className="container pol-wrap">
        <aside className="pol-side" aria-label="On this page">
          <PolicyToc items={[...p.sections.map((s, i) => ({ id: s.id, label: `${i + 1}. ${s.title}` })),...additional.map(s=>({id:s.id,label:s.label}))]} />
          <nav className="pol-others" aria-label="Other policies">
            <p>Other policies</p>
            <ul role="list">{others.map((o) => <li key={o.slug}><Link href={`/${o.slug}`}>{o.title}</Link></li>)}</ul>
          </nav>
        </aside>

        <article className="pol-body">
          <section className="pol-short" aria-labelledby="pol-short-h">
            <h2 id="pol-short-h">In short</h2>
            <ul role="list">{p.inShort.map((x) => <li key={x}><Inline text={x} /></li>)}</ul>
          </section>

          {p.sections.map((s, i) => (
            <section key={s.id} id={s.id} className="pol-sec" aria-labelledby={`${s.id}-h`}>
              <h2 id={`${s.id}-h`}>
                <span className="pol-num" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                {s.title}
                <a className="pol-anchor" href={`#${s.id}`} aria-label={`Link to “${s.title}”`}>#</a>
              </h2>
              {s.body.map((b, j) => <PolicyBlockView key={j} b={b} />)}
              {p.slug === "cookies" && s.id === "control" && <CookieSettingsButton label="Change cookie settings" className="btn btn-outline" />}
            </section>
          ))}

          {additional.map(s=><div key={s.id} className="pol-extra">{s.content}</div>)}
          <aside className="pol-contact" aria-label="Questions">
            <div>
              <h2>Questions about this policy?</h2>
              <p>Use the contact form to reach the team.</p>
            </div>
            <ul role="list">
              <li><span>Privacy and your data</span><Link href="/contact?reason=General+enquiry#message">Contact PSF</Link></li>
              <li><span>Corrections</span><Link href="/corrections#message">Request a correction</Link></li>
              <li><span>Editorial and everything else</span><Link href="/contact?reason=Editorial#message">Editorial enquiry</Link></li>
            </ul>
          </aside>
        </article>
      </div>
      <JsonLd data={graph(
        { "@type": "WebPage", "@id": siteUrl(`/${p.slug}`), url: siteUrl(`/${p.slug}`), name: p.title, description: p.summary, datePublished: p.effective, dateModified: p.updated, inLanguage: "en-GB" },
        breadcrumbSchema(crumbs),
      )} />
    </>
  );
}
