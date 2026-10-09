"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronDown, CloseIcon, MenuIcon, SearchIcon } from "./Icons";
import { NavIcon } from "./NavIcon";
import { openSearch } from "./SearchLauncher";

export type NavGroup = {
  label: string;
  href: string;
  intro?: string;
  count?: number;
  featured?: { kicker: string; title: string; href: string; image: string | null; meta?: string; art?: "map" | "pulse" | "paper" };
  children?: { label: string; href: string; description?: string; icon?: string; count?: number }[];
  /** Multi-column mega panel (e.g. all topics with their sections). */
  columns?: { label: string; href: string; count?: number; children: { label: string; href: string; icon?: string; count?: number }[] }[];
  /** Extra path prefixes that count as "in this section". */
  match?: string[];
};

const PORTAL = (process.env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:3002").replace(/\/+$/, "");
/** Compare by path only: menu links may be absolute (see siteHref) while usePathname() is relative. */
const pathOf = (href: string) => (href.startsWith("http") ? new URL(href).pathname.replace(/\/$/, "") || "/" : href);
const isCurrent = (pathname: string, href: string) => { const p = pathOf(href); return pathname === p || (p !== "/" && pathname.startsWith(p + "/")); };
const inGroup = (pathname: string, g: NavGroup) => (g.match ? g.match.some((m) => isCurrent(pathname, m)) : isCurrent(pathname, g.href));
const OPEN_DELAY = 110;
const CLOSE_DELAY = 220;

/** Slim header with hover mega-panels: each section shows its parts, their size, and a story to start with. */
/** `home` is the main site's absolute address, so the logo leads home from research.forumstrategic.com too. */
export function Header({ nav, home = "/" }: { nav: NavGroup[]; editionLabel?: string; home?: string }) {
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState<string | null>(null);
  const [dir, setDir] = useState(0);
  const [ind, setInd] = useState<{ x: number; w: number } | null>(null);
  const [mobile, setMobile] = useState(false);
  const [mobileGroup, setMobileGroup] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const hdrRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openRef = useRef<string | null>(null);
  openRef.current = open;
  const [returnTo, setReturnTo] = useState(pathname);
  useEffect(() => { setReturnTo(window.location.href); }, [pathname]);
  const [me, setMe] = useState<{ name: string } | null>(null);

  // Signed-in state comes from the same-origin API proxy (first-party session cookie).
  useEffect(() => {
    fetch("/api/v1/auth/me", { credentials: "same-origin" }).then((r) => r.json()).then((d) => setMe(d.user ?? null)).catch(() => undefined);
  }, []);

  const groups = nav.filter((g) => g.children);
  const current = groups.find((g) => g.label === open);

  const show = useCallback((label: string | null) => {
    const prev = openRef.current;
    setDir(label && prev && label !== prev ? (nav.findIndex((g) => g.label === label) > nav.findIndex((g) => g.label === prev) ? 1 : -1) : 0);
    setOpen(label);
    if (label) {
      const btn = navRef.current?.querySelector<HTMLElement>(`[data-menu="${label}"]`);
      if (btn) setInd({ x: btn.offsetLeft, w: btn.offsetWidth });
    }
  }, [nav]);

  const schedule = useCallback((label: string | null, delay: number) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => show(label), delay);
  }, [show]);
  const cancel = () => { if (timer.current) clearTimeout(timer.current); };

  const close = useCallback((focus: boolean) => {
    cancel();
    const cur = openRef.current;
    if (cur && focus) navRef.current?.querySelector<HTMLButtonElement>(`[data-menu="${cur}"]`)?.focus();
    setOpen(null);
  }, []);

  useEffect(() => {
    setOpen(null);
    setMobile(false);
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close(true);
    const outside = (e: Event) => {
      if (hdrRef.current && !hdrRef.current.contains(e.target as Node)) close(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open, close]);

  useEffect(() => {
    if (!mobile) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Tab") {
        const items = Array.from(hdrRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input') ?? [])
          .filter((el) => el.getClientRects().length && !el.closest('[inert]'));
        const first = items[0], last = items.at(-1);
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
      if (e.key === "Escape") {
        setMobile(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    document.documentElement.classList.add("menu-locked");
    return () => {
      document.removeEventListener("keydown", onKey);
      document.documentElement.classList.remove("menu-locked");
    };
  }, [mobile]);

  useEffect(() => {
    const media = matchMedia("(min-width: 1200px)");
    const resize = () => { if (media.matches) { setMobile(false); setMobileGroup(null); } };
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);

  const hover = (e: React.PointerEvent) => e.pointerType === "mouse";

  return (
    <header className="hdr" ref={hdrRef} data-scrolled={scrolled} data-menu-open={mobile} data-mega={open ? "open" : undefined}
      onPointerLeave={(e) => hover(e) && open && schedule(null, CLOSE_DELAY)} onPointerEnter={(e) => hover(e) && open && cancel()}>
      <div className="container hdr-row">
        <Link href={home} className="hdr-brand">
          <span className="hdr-seal"><Image src="/brand/psf-emblem-300.png" alt="" width={300} height={300} loading="eager" sizes="44px" /></span>
          <span className="hdr-name">Pakistan Strategic Forum<span className="sr-only">, home</span></span>
        </Link>

        <nav className="hdr-nav" aria-label="Main" ref={navRef}>
          <ul role="list">
            {nav.map((g) => {
              const cur = inGroup(pathname, g);
              if (!g.children) {
                return (
                  <li key={g.label} onPointerEnter={(e) => hover(e) && schedule(null, open ? 60 : 0)}>
                    <Link href={g.href} className="hdr-link" aria-current={cur ? "page" : undefined}>{g.label}</Link>
                  </li>
                );
              }
              const isOpen = open === g.label;
              return (
                <li key={g.label} onPointerEnter={(e) => hover(e) && schedule(g.label, open ? 40 : OPEN_DELAY)}>
                  <button type="button" className="hdr-link" data-menu={g.label} data-current={cur || undefined} aria-expanded={isOpen} aria-controls="mega"
                    onClick={() => (isOpen ? close(false) : show(g.label))}>
                    {g.label} <ChevronDown size={14} />
                  </button>
                </li>
              );
            })}
          </ul>
          <span className="hdr-ind" aria-hidden="true" data-on={!!open} style={ind ? { transform: `translateX(${ind.x}px)`, width: ind.w } : undefined} />
        </nav>

        <div className="hdr-actions">
          <button type="button" className="icon-btn" onClick={openSearch} aria-label="Search">
            <SearchIcon size={19} />
          </button>
          {me ? (
            <a href={`${PORTAL}/dashboard`} className="hdr-signin hdr-me" title="Your PSF workspace"><span className="hdr-avatar" aria-hidden="true">{me.name.replace(/^(Dr\.|Prof\.)\s+/, "").split(/\s+/).map((w) => w[0]).slice(0, 2).join("")}</span>My account</a>
          ) : <a href={`${PORTAL}/login?next=${encodeURIComponent(returnTo)}`} className="hdr-signin">Sign in</a>}
          <Link href="/#newsletter" className="btn btn-primary btn-sm hdr-sub">Subscribe</Link>
          <button ref={toggleRef} type="button" className="icon-btn hdr-toggle" aria-expanded={mobile} aria-controls="mobile-menu" onClick={() => setMobile((v) => !v)}>
            {mobile ? <CloseIcon /> : <MenuIcon />}
            <span className="sr-only">{mobile ? "Close menu" : "Open menu"}</span>
          </button>
        </div>
      </div>

      {/* Mega panel — one shared surface; content slides between sections */}
      <div id="mega" className="mega" data-open={!!current} inert={!current} role="region" aria-label={current ? `${current.label} menu` : undefined}>
        {current && (
          <div className="container mega-grid" key={current.label} data-dir={dir}>
            <div className="mega-intro">
              <p className="mega-eyebrow">{current.count ? `${current.count} articles` : current.label === "Research" ? "PSF Research" : "Explore"}</p>
              <h2 className="mega-title">{current.label}</h2>
              {current.intro && <p className="mega-lede">{current.intro}</p>}
              <Link href={current.href} className="mega-all">{current.label === "Topics" ? "Browse all topics" : `Explore all ${current.label}`} <ArrowRight size={15} /></Link>
            </div>
            {current.columns ? (
              <div className="mega-cols">
                {current.columns.map((col, ci) => (
                  <div key={col.href} className="mega-col" style={{ "--i": ci } as React.CSSProperties}>
                    <Link href={col.href} className="mega-col-head" title={col.label}><span className="mega-col-label">{col.label}</span>{typeof col.count === "number" && <em>{col.count}</em>}</Link>
                    <ul role="list">
                      {col.children.map((c) => (
                        <li key={c.href}>
                          <Link href={c.href} aria-current={pathname === pathOf(c.href) ? "page" : undefined}>
                            <span className="mega-col-ico"><NavIcon name={c.icon} size={16} /></span>{c.label}
                            {!!c.count && <span className="mega-col-n">{c.count}</span>}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ) : (
            <ul role="list" className={`mega-links${(current.children?.length ?? 0) > 4 ? " many" : ""}`}>
              {current.children!.map((c, i) => (
                <li key={c.href} style={{ "--i": i } as React.CSSProperties}>
                  <Link href={c.href} aria-current={pathname === pathOf(c.href) ? "page" : undefined}>
                    <span className="mega-ico"><NavIcon name={c.icon} /></span>
                    <span className="mega-txt">
                      <strong>{c.label}{typeof c.count === "number" && <em>{c.count}</em>}</strong>
                      {c.description && <span>{c.description}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            )}
            {current.featured && (
              <Link href={current.featured.href} className="mega-feat">
                <span className={`mega-feat-img${current.featured.image ? "" : ` art art-${current.featured.art ?? "paper"}`}`}>
                  {current.featured.image?.endsWith(".svg") ? <img src={current.featured.image} alt="" className="mega-feat-svg" /> /* eslint-disable-line @next/next/no-img-element */ : current.featured.image ? <Image src={current.featured.image} alt="" fill sizes="300px" /> : <NavIcon name={current.featured.art === "map" ? "globe" : current.featured.art === "pulse" ? "live" : "paper"} size={40} />}
                </span>
                <span className="mega-feat-kicker">{current.featured.kicker}</span>
                <strong>{current.featured.title}</strong>
                {current.featured.meta && <span className="mega-feat-meta">{current.featured.meta}</span>}
              </Link>
            )}
          </div>
        )}
      </div>
      <div className="mega-scrim" data-open={!!current} aria-hidden="true" onClick={() => close(false)} />

      <div id="mobile-menu" className="mnav" data-open={mobile} inert={!mobile} onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setMobile(false); }}>
        <nav className="container" aria-label="Main">
          <button type="button" className="mnav-search" onClick={() => { setMobile(false); openSearch(); }}>
            <SearchIcon size={18} /> Search articles
          </button>
          <ul role="list">
            {nav.map((g) => (
              <li key={g.label} className="mnav-group">
                <div className="mnav-row">
                  <Link href={g.href} aria-current={inGroup(pathname, g) ? "page" : undefined}>{g.label}</Link>
                  {g.children && (
                    <button type="button" aria-expanded={mobileGroup === g.label} onClick={() => setMobileGroup((c) => (c === g.label ? null : g.label))}>
                      <ChevronDown size={20} /><span className="sr-only">{g.label} sections</span>
                    </button>
                  )}
                </div>
                {g.children && mobileGroup === g.label && (
                  <ul role="list" className="mnav-sub">
                    {(g.columns ? g.columns.map((c) => ({ label: c.label, href: c.href, icon: c.children[0]?.icon })) : g.children).map((c) => (
                      <li key={c.href}><Link href={c.href}><span className="mnav-ico"><NavIcon name={c.icon} size={18} /></span>{c.label}</Link></li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
          <div className="mnav-foot">
            <Link href={`${home.replace(/\/$/, "")}/about`}>About</Link>
            <Link href={`${home.replace(/\/$/, "")}/write`}>Write for PSF</Link>
            <a href={`${PORTAL}/login?next=${encodeURIComponent(returnTo)}`}>Sign in</a>
          </div>
        </nav>
        <div className="mnav-actions">
          <div className="container mnav-actions-inner">
            <button type="button" className="btn btn-outline mnav-close" aria-label="Close menu" onClick={() => { setMobile(false); toggleRef.current?.focus(); }}>
              <CloseIcon size={18} /> Close
            </button>
            <Link href={`${home}#newsletter`} className="btn btn-primary mnav-sub-btn">Subscribe</Link>
          </div>
        </div>
      </div>
    </header>
  );
}
