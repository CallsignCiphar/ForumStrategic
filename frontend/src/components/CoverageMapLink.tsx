import Link from 'next/link';
/** Lightweight entry to the live coverage explorer; no invented points or statistics. */
export function CoverageMapLink(){return <aside className="browse-coverage-map" aria-label="Coverage map"><h2>Coverage map</h2><Link href="/global-watch" aria-label="Explore PSF coverage on Global Watch"><img src="/atlas/preview.svg" alt="" width={320} height={320} loading="lazy"/><span>Explore Global Watch →</span></Link><p>Boundaries and place names do not imply endorsement or acceptance by PSF. <Link href="/disclaimer#maps">Read the map disclaimer</Link>.</p></aside>;}
