"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSaved } from "./useSaved";
import { rPath } from "@/lib/site";

const PORTAL = (process.env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:3002").replace(/\/+$/, "");
const LINKS = [
  { href: rPath("/"), label: "Overview", exact: true },
  { href: rPath("/library"), label: "Library" },
  { href: rPath("/calls"), label: "Calls for papers" },
  { href: rPath("/guidelines"), label: "For authors" },
  { href: rPath("/scholars"), label: "Scholars" },
];

/** Section bar shared by every research page: where you are, your library, and the way to submit. */
export function ResearchNav() {
  const path = usePathname() ?? "";
  const { saved } = useSaved();
  const on = (l: (typeof LINKS)[number]) => (l.exact ? path === l.href : path.startsWith(l.href));
  return (
    <div className="rnav">
      <div className="container rnav-row">
        <Link href={rPath("/")} className="rnav-brand"><span>PSF</span> Research</Link>
        <nav aria-label="Research">
          <ul role="list">
            {LINKS.map((l) => <li key={l.href}><Link href={l.href} aria-current={on(l) ? "page" : undefined}>{l.label}</Link></li>)}
          </ul>
        </nav>
        <div className="rnav-act">
          <Link href={rPath("/saved")} className="rnav-saved" aria-current={path === rPath("/saved") ? "page" : undefined}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4V3Z" /></svg>
            My library{saved.length > 0 && <em>{saved.length}</em>}
          </Link>
          <a href={`${PORTAL}/submissions/new?type=research`} className="btn btn-gold btn-sm">Submit a paper</a>
        </div>
      </div>
    </div>
  );
}
