"use client";
import {SocialLinks} from "./SocialLinks";
import type {SocialChannel} from "@psf/contracts";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronDown, Globe2, Menu, Search, X } from "lucide-react";
import { openSearch } from "./SearchLauncher";
import { ReaderTextSize } from "./ReaderTextSize";

type NavFeature = { kicker: string; title: string; href: string; image: string | null; imageSrcSet?:string; meta?: string; art?: "map" | "pulse" | "paper" };
type NavItem = { label: string; href: string; description?: string; icon?: string; count?: number };
export type NavGroup = NavItem & {
  intro?: string; featured?: NavFeature; children?: NavItem[];
  columns?: (NavItem & { children: NavItem[]; featured?: NavFeature })[];
  match?: string[];
};
const pathOf = (href: string) => href.startsWith("http") ? new URL(href).pathname.replace(/\/$/, "") || "/" : href;
const isCurrent = (path: string, href: string) => { const p = pathOf(href); return path === p || (p !== "/" && path.startsWith(p + "/")); };
const inGroup = (path: string, g: NavGroup) => (g.match || [g.href]).some((p) => isCurrent(path, p));

export type HeaderCopy={utilityLeft:{label:string;href:string}[];utilityRight:{label:string;href:string}[];writeLabel:string;signInLabel:string;dashboardLabel:string};
export function Header({ logo,logoSrcSet,copy,nav, home = "/", date,siteName="Pakistan Strategic Forum",social=[],headlines=[] }: {headlines?:{slug:string;headline:string;location?:string|null}[]; logo?:string;logoSrcSet?:string;copy?:HeaderCopy;nav: NavGroup[]; home?: string; date?: string;siteName?:string;social?:SocialChannel[] }) {
  const pathname = usePathname() || "/";
  const query = useSearchParams()?.toString() || "";
  const [open, setOpen] = useState<string | null>(null);
  const [topic, setTopic] = useState<string | null>(null);
  const [mobile, setMobile] = useState(false);
  const [menuTop, setMenuTop] = useState(0);
  const [mobileGroup, setMobileGroup] = useState<string | null>(null);
  const [returnTo, setReturnTo] = useState(pathname + (query ? "?" + query : ""));
  const [me, setMe] = useState<{ name: string } | null>(null);
  const headerRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const measureMenuTop = useCallback(() => Math.max(0, Math.ceil(headerRef.current?.getBoundingClientRect().bottom || 0)), []);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const current = nav.find((g) => g.label === open);
  const selected = current?.columns?.find((c) => c.href === topic) || current?.columns?.[0];
  const destination = (path: string) => home.replace(/\/$/, "") + path;
  const login = destination("/sign-in") + "?next=" + encodeURIComponent(returnTo);
  const cancelTimer = useCallback(() => { if (timer.current) clearTimeout(timer.current); }, []);
  const close = useCallback((restore = false) => {
    cancelTimer(); setOpen(null);
    if (restore) triggerRef.current?.focus();
  }, [cancelTimer]);
  const show = (label: string) => { cancelTimer(); setMenuTop(measureMenuTop()); setOpen(label); };
  const schedule = (label: string | null, delay: number) => {
    cancelTimer(); timer.current = setTimeout(() => { if (label) setMenuTop(measureMenuTop()); setOpen(label); }, delay);
  };
  const closeMobile = () => { setMobile(false); toggleRef.current?.focus(); };
  const mouse = (e: React.PointerEvent) => e.pointerType === "mouse";

  useEffect(() => {
    const updateReturnTo = () => setReturnTo(window.location.href);
    updateReturnTo(); cancelTimer(); setOpen(null); setMobile(false);
    window.addEventListener("hashchange", updateReturnTo);
    return () => window.removeEventListener("hashchange", updateReturnTo);
  }, [pathname, query, cancelTimer]);
  useEffect(() => {
    const abort = new AbortController();
    fetch("/api/v1/auth/me", { credentials: "same-origin", signal: abort.signal })
      .then((r) => r.ok ? r.json() : { user: null }).then((d) => setMe(d.user || null)).catch(() => undefined);
    return () => abort.abort();
  }, []);
  useEffect(() => cancelTimer, [cancelTimer]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); close(true); } };
    const outside = (e: Event) => { if (!headerRef.current?.contains(e.target as Node)) close(); };
    document.addEventListener("keydown", key); document.addEventListener("pointerdown", outside); document.addEventListener("focusin", outside);
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("pointerdown", outside); document.removeEventListener("focusin", outside); };
  }, [open, close]);
  // Both desktop and mobile overlays follow the real sticky-header edge,
  // including the utility bar, font/viewport changes and the scrolled position.
  useEffect(() => {
    if (!mobile && !open) return;
    const positionMenu = () => setMenuTop(measureMenuTop());
    positionMenu();
    const observer = new ResizeObserver(positionMenu);
    if (headerRef.current) observer.observe(headerRef.current);
    window.addEventListener("resize", positionMenu);
    window.addEventListener("scroll", positionMenu, {passive:true});
    window.visualViewport?.addEventListener("resize", positionMenu);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", positionMenu);
      window.removeEventListener("scroll", positionMenu);
      window.visualViewport?.removeEventListener("resize", positionMenu);
    };
  }, [mobile, open, measureMenuTop]);
  useEffect(() => {
    if (!mobile) return;
    const main = document.querySelector("main"), footer = document.querySelector<HTMLElement>(".site-footer");
    const oldMain = main?.inert, oldFooter = footer?.inert;
    if (main) main.inert = true; if (footer) footer.inert = true;
    document.documentElement.classList.add("menu-locked");
    const frame = requestAnimationFrame(() => menuRef.current?.querySelector<HTMLButtonElement>(".mnav-search")?.focus());
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); setMobile(false); toggleRef.current?.focus(); }
      if (e.key !== "Tab") return;
      const items = Array.from(headerRef.current?.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),summary,input') || []).filter((el) => el.getClientRects().length && !el.closest("[inert]"));
      const first = items[0], last = items.at(-1);
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
      if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
    };
    document.addEventListener("keydown", key);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", key); document.documentElement.classList.remove("menu-locked");
      if (main) main.inert = !!oldMain; if (footer) footer.inert = !!oldFooter;
    };
  }, [mobile]);
  useEffect(() => {
    const media = matchMedia("(min-width: 1200px)");
    const resize = () => { setOpen(null); if (media.matches) { setMobile(false); setMobileGroup(null); } };
    media.addEventListener("change", resize); return () => media.removeEventListener("change", resize);
  }, []);
  const openKeyboardMenu = (e: React.KeyboardEvent<HTMLButtonElement>, g: NavGroup) => {
    if (e.key !== "ArrowDown") return;
    e.preventDefault(); triggerRef.current = e.currentTarget; show(g.label);
    requestAnimationFrame(() => headerRef.current?.querySelector<HTMLElement>("#mega button,#mega a")?.focus());
  };

  return <>
    <div className="utility-bar">
      <div className="container utility-inner">
        <div className="utility-group"><span className="utility-date">{date}</span>{(copy?.utilityLeft||[{label:'Global Watch',href:'/global-watch'}]).map((a,i)=><Link key={i} href={a.href}>{a.label}</Link>)}{headlines.length>0&&<div className="utility-highlights" aria-label="Latest newsroom updates">{headlines.slice(0,2).map(item=><Link key={item.slug} href={"/newsroom/"+item.slug}>{item.location&&<strong>{item.location}</strong>}<span>{item.headline}</span></Link>)}</div>}</div>
        <div className="utility-group"><ReaderTextSize /><SocialLinks channels={social} placement="utility"/>{(copy?.utilityRight||[{label:'Advertise',href:'/advertise'}]).map((a,i)=><Link key={i} href={a.href}>{a.label}</Link>)}</div>
      </div>
    </div>
    <header ref={headerRef} className="hdr" data-menu-open={mobile}
      onPointerLeave={(e) => { if (mouse(e)) schedule(null, 180); }} onPointerEnter={(e) => { if (mouse(e)) cancelTimer(); }}>
      <div className="container hdr-row">
        <Link className="hdr-brand" href={home} aria-label={siteName+", home"}><span className="hdr-seal"><img src={logo||"/brand/psf-emblem-300.png"} srcSet={logoSrcSet} alt="" width={48} height={48} fetchPriority="high" sizes="48px" /></span><span className="hdr-name">{siteName==="Pakistan Strategic Forum"?<><span>Pakistan</span>{" "}<span>Strategic Forum</span></>:<span>{siteName}</span>}</span></Link>
        <nav className="hdr-nav" aria-label="Main"><ul role="list">{nav.map((g) => <li key={g.label} onPointerEnter={(e) => { if (mouse(e)) schedule(g.children ? g.label : null, 120); }}>
          {g.children ? <button type="button" className="hdr-link" aria-expanded={open === g.label} aria-controls="mega" data-current={inGroup(pathname, g) || undefined}
            onClick={(e) => { triggerRef.current = e.currentTarget; open === g.label ? close() : show(g.label); }} onKeyDown={(e) => openKeyboardMenu(e, g)}>
            {g.label}<ChevronDown size={14} strokeWidth={1.5} aria-hidden="true" />
          </button> : <Link className="hdr-link" href={g.href} aria-current={inGroup(pathname, g) ? "page" : undefined}>{g.label}</Link>}
        </li>)}</ul></nav>
        <div className="hdr-actions">
          <button ref={searchRef} className="icon-btn" type="button" aria-label="Search" onClick={() => { close(); setMobile(false); searchRef.current?.focus(); openSearch(); }}><Search size={20} strokeWidth={1.5} aria-hidden="true" /></button>
          {me ? <a className="hdr-signin hdr-me" href={destination("/portal")}><span className="hdr-avatar" aria-hidden="true">{me.name.split(/\s+/).map((n) => n[0]).slice(0, 2).join("")}</span>{copy?.dashboardLabel||'Dashboard'}</a> : <Link href={login} className="hdr-signin">{copy?.signInLabel||'Sign in'}</Link>}
          <Link href={destination("/join")} className="btn btn-primary hdr-sub">{copy?.writeLabel||'Write for PSF'}</Link>
          <button ref={toggleRef} type="button" className="icon-btn hdr-toggle" aria-expanded={mobile} aria-controls="mobile-menu" aria-label={mobile ? "Close menu" : "Open menu"} onClick={() => { close(); if (!mobile) setMenuTop(measureMenuTop()); setMobile((v) => !v); }}>
            {mobile ? <X size={22} strokeWidth={1.5} /> : <Menu size={22} strokeWidth={1.5} />}
          </button>
        </div>
      </div>
      <div id="mega" className={"mega" + (current?.columns ? "" : " mega-dropdown")} data-open={!!current} inert={!current} role="region" aria-label={current ? current.label + " menu" : undefined}>
        {current && (current.columns && selected ? <>
          <div className="container mega-grid">
            <div className="mega-topics" role="group" aria-label="Choose topic">
              {current.columns.map((c, i) => <button type="button" className="mega-topic" key={c.href} aria-pressed={selected.href === c.href} onPointerEnter={(e) => { if (mouse(e)) setTopic(c.href); }} onFocus={() => setTopic(c.href)} onClick={() => setTopic(c.href)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); const buttons = e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>("button"); buttons?.[(i + (e.key === "ArrowDown" ? 1 : -1) + current.columns!.length) % current.columns!.length]?.focus(); }
                  if (e.key === "ArrowRight") { e.preventDefault(); headerRef.current?.querySelector<HTMLElement>(".mega-section-title")?.focus(); }
                }}>{c.label}<span>{c.count}</span></button>)}
            </div>
            <div><Link className="mega-section-title" href={selected.href}>{selected.label}<ArrowRight size={18} strokeWidth={1.5} aria-hidden="true" /></Link>
              <ul className="mega-sublinks" role="list">{selected.children.map((c) => <li key={c.href}><Link href={c.href} aria-current={pathname === pathOf(c.href) ? "page" : undefined}>{c.label}{typeof c.count === "number" && <em>{c.count}</em>}</Link></li>)}</ul>
            </div>
            {selected.featured && <Link className="mega-feature" href={selected.featured.href}>
              {selected.featured.image && <span className="mega-feature-image"><img src={selected.featured.image} srcSet={selected.featured.imageSrcSet} alt="" width={300} height={200} style={{width:"100%",height:"100%"}} sizes="300px" loading="lazy" /></span>}
              <span className="label">{selected.featured.kicker}</span><strong>{selected.featured.title}</strong><small>{selected.featured.meta}</small>
            </Link>}
          </div>
          <div className="mega-bottom"><div className="container"><Link href={current.href}>Browse all topics<ArrowRight size={16} strokeWidth={1.5} /></Link><Link href={destination("/global-watch")}>See coverage on Global Watch<Globe2 size={16} strokeWidth={1.5} /></Link></div></div>
        </> : <div className="container mega-grid"><ul className="mega-dropdown-list" role="list">{current.children?.map((c) => <li key={c.href}><Link href={c.href}><strong>{c.label}</strong>{c.description && <span>{c.description}</span>}</Link></li>)}</ul></div>)}
      </div>
      <div className="mega-scrim" aria-hidden="true" data-open={!!current} style={{top:menuTop}} onClick={() => close()} />
      <div id="mobile-menu" ref={menuRef} className="mnav" data-open={mobile} style={{"--mobile-menu-top":menuTop+"px"} as React.CSSProperties} inert={!mobile} onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setMobile(false); }}>
        <nav className="container" aria-label="Mobile main">
          <button type="button" className="mnav-search" onClick={() => { setMobile(false); searchRef.current?.focus(); openSearch(); }}><Search size={20} strokeWidth={1.5} aria-hidden="true" />Search PSF</button>
          <ul role="list">{nav.map((g) => <li className="mnav-group" key={g.label}>
            <div className="mnav-row"><Link href={g.href} aria-current={inGroup(pathname, g) ? "page" : undefined}>{g.label}</Link>{g.children && <button type="button" aria-label={g.label + " sections"} aria-expanded={mobileGroup === g.label} aria-controls={"mobile-" + g.label.toLowerCase().replaceAll(" ", "-")} onClick={() => setMobileGroup((v) => v === g.label ? null : g.label)}><ChevronDown size={20} strokeWidth={1.5} /></button>}</div>
            {g.children && mobileGroup === g.label && <ul className="mnav-sub" id={"mobile-" + g.label.toLowerCase().replaceAll(" ", "-")} role="list">
              {g.columns ? g.columns.map((c) => <li key={c.href}><details><summary>{c.label}</summary><ul role="list"><li><Link href={c.href}>All {c.label}</Link></li>{c.children.map((s) => <li key={s.href}><Link href={s.href}>{s.label}</Link></li>)}</ul></details></li>) : g.children.map((c) => <li key={c.href}><Link href={c.href}>{c.label}</Link></li>)}
            </ul>}
          </li>)}</ul>
          <div className="mnav-foot"><span className="utility-date">{date}</span><ReaderTextSize /></div>
        </nav>
        <div className="mnav-actions"><div className="mnav-actions-inner" style={{ gridTemplateColumns: "44px 1fr 1.35fr" }}>
          <button className="icon-btn" type="button" aria-label="Close navigation" onClick={closeMobile}><X size={20} strokeWidth={1.5} /></button>
          <Link href={me ? destination("/portal") : login} className="btn btn-outline">{me ? copy?.dashboardLabel||'Dashboard' : copy?.signInLabel||'Sign in'}</Link><Link href={destination("/join")} className="btn btn-primary">{copy?.writeLabel||'Write for PSF'}</Link>
        </div></div>
      </div>
    </header>
  </>;
}
