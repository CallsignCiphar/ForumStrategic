import Image from "next/image";
import Link from "next/link";
import { INFO_PAGES } from "@/lib/pages";
import type { Topic } from "@psf/contracts";
import { siteHref, topicHref } from "@/lib/site";

export function Footer({ topics }: { topics: Topic[] }) {
  const year = new Date().getFullYear();
  const group = (g: string) => INFO_PAGES.filter((p) => p.group === g);
  return (
    <footer className="site-footer">
      <div className="container footer-top">
        <div className="footer-brand">
          <span className="footer-emblem"><Image src="/brand/psf-emblem-300.png" alt="" width={300} height={300} sizes="88px" /></span>
          <p className="footer-name">Pakistan Strategic Forum</p>
          <p className="footer-about">
            Reporting, explainers and analysis on defence, national security, geopolitics and military history, with a
            focus on Pakistan.
          </p>
        </div>
        <nav className="footer-col" aria-labelledby="f-coverage">
          <h2 id="f-coverage">Coverage</h2>
          <ul>
            <li><Link href={siteHref("/latest")}>Latest</Link></li>
            {topics.map((t) => (
              <li key={t.slug}><Link href={siteHref(topicHref(t.slug))}>{t.name}</Link></li>
            ))}
          </ul>
        </nav>
        <nav className="footer-col" aria-labelledby="f-publication">
          <h2 id="f-publication">Publication</h2>
          <ul>
            <li><Link href={siteHref("/about")}>About PSF</Link></li>
            {group("publication").map((p) => (
              <li key={p.slug}><Link href={siteHref(`/${p.slug}`)}>{p.title}</Link></li>
            ))}
          </ul>
        </nav>
        <nav className="footer-col" aria-labelledby="f-work">
          <h2 id="f-work">Work with us</h2>
          <ul>
            {group("work").map((p) => (
              <li key={p.slug}><Link href={siteHref(`/${p.slug}`)}>{p.title}</Link></li>
            ))}
          </ul>
        </nav>
        <nav className="footer-col" aria-labelledby="f-legal">
          <h2 id="f-legal">Legal &amp; data</h2>
          <ul>
            {group("legal").map((p) => (
              <li key={p.slug}><Link href={siteHref(`/${p.slug}`)}>{p.title}</Link></li>
            ))}
            <li><a href={siteHref("/feed.xml")}>RSS feed</a></li>
            <li><a href={siteHref("/llms.txt")}>llms.txt</a></li>
          </ul>
        </nav>
      </div>
      <div className="container footer-wordmark" aria-hidden="true">
        <span>Pakistan Strategic Forum</span>
      </div>
      <div className="footer-bottom">
        <div className="container footer-bottom-inner">
          <p>© {year} Pakistan Strategic Forum. Archive articles retain their original publication dates.</p>
          <ul className="machine-links" aria-label="Machine-readable resources">
            <li><a href={siteHref("/sitemap.xml")}>Sitemap</a></li>
            <li><a href={siteHref("/feed.xml")}>RSS</a></li>
            <li><a href={siteHref("/llms.txt")}>llms.txt</a></li>
            <li><a href={siteHref("/llms-full.txt")}>llms-full.txt</a></li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
