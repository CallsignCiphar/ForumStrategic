"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, ChevronDown, Globe2, Menu, Search, X } from "lucide-react";
import { openSearch } from "./SearchLauncher";
import { ReaderTextSize } from "./ReaderTextSize";
import { btn, Cover } from "./ui";
import clsx from "clsx";

type NavFeature = { kicker: string; title: string; href: string; image: string | null; imageSrcSet?:string; unoptimized?:boolean; meta?: string; art?: "map" | "pulse" | "paper" };
type NavItem = { label: string; href: string; description?: string; icon?: string; count?: number };
export type NavGroup = NavItem & {
  intro?: string; featured?: NavFeature; children?: NavItem[];
  columns?: (NavItem & { children: NavItem[]; featured?: NavFeature })[];
  match?: string[];
};
const pathOf = (href: string) => href.startsWith("http") ? new URL(href).pathname.replace(/\/$/, "") || "/" : href;
const isCurrent = (path: string, href: string) => { const p = pathOf(href); return path === p || (p !== "/" && path.startsWith(p + "/")); };
const inGroup = (path: string, g: NavGroup) => (g.match || [g.href]).some((p) => isCurrent(path, p));

export type HeaderCopy={utilityLeft:{label:string;href:string}[];utilityRight:{label:string;href:string}[];writeLabel:string;writeHref?:string;writeAvailable?:boolean;signInLabel:string;dashboardLabel:string};
export function Header({ logo,logoSrcSet,copy,nav, home = "/", date,siteName="Pakistan Strategic Forum",utilitySocial=null,headlines=[] }: {headlines?:{slug:string;headline:string;location?:string|null;breaking?:boolean}[]; logo?:string;logoSrcSet?:string;copy?:HeaderCopy;nav: NavGroup[]; home?: string; date?: string;siteName?:string;utilitySocial?:React.ReactNode }) {
  const pathname = usePathname() || "/";
  const query = useSearchParams()?.toString() || "";
  const [open, setOpen] = useState<string | null>(null);
  const [mobile, setMobile] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [mobileGroup, setMobileGroup] = useState<string | null>(null);
  const [returnTo, setReturnTo] = useState(pathname + (query ? "?" + query : ""));
  const [me, setMe] = useState<{ name: string } | null>(null);
  const headerRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollPosition = useRef(0);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const current = nav.find((g) => g.label === open);
  const destination = (path: string) => home.replace(/\/$/, "") + path;
  const login = destination("/sign-in") + "?next=" + encodeURIComponent(returnTo);
  const cancelTimer = useCallback(() => { if (timer.current) clearTimeout(timer.current); }, []);
  const close = useCallback((restore = false) => {
    cancelTimer(); setOpen(null);
    if (restore) triggerRef.current?.focus();
  }, [cancelTimer]);
  const show = (label: string | null) => { cancelTimer(); setOpen(label); };
  const scheduleClose = () => {
    cancelTimer();
    timer.current = setTimeout(() => setOpen(null), 140);
  };
  const closeMobile = useCallback(() => { setMobile(false); requestAnimationFrame(() => toggleRef.current?.focus()); }, []);
  const mouse = (e: React.PointerEvent) => e.pointerType === "mouse";

  useEffect(() => {
    const updateReturnTo = () => setReturnTo(window.location.href);
    updateReturnTo(); cancelTimer(); setOpen(null); setMobile(false); setHidden(false);
    window.addEventListener("hashchange", updateReturnTo);
    return () => window.removeEventListener("hashchange", updateReturnTo);
  }, [pathname, query, cancelTimer]);
  useEffect(() => {
    const abort = new AbortController();
    fetch("/api/v1/auth/me", { credentials: "same-origin", cache:"no-store", signal: abort.signal })
      .then((r) => r.ok ? r.json() : { user: null }).then((d) => setMe(d.user || null)).catch(() => undefined);
    return () => abort.abort();
  }, []);
  useEffect(() => cancelTimer, [cancelTimer]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); close(true); } };
    const outside = (event: Event) => {
      if (!headerRef.current?.contains(event.target as Node)) close();
    };
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open, close]);
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY, direction = y - scrollPosition.current;
      setScrolled(y > 8);
      if (y <= 220 || direction < -6) setHidden(false);
      else if (direction > 6 && !open && !mobile &&
        !document.documentElement.classList.contains("search-open") &&
        !headerRef.current?.contains(document.activeElement)) setHidden(true);
      scrollPosition.current = y;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [open, mobile]);
  useEffect(() => {
    if (!mobile) return;
    const main = document.querySelector("main"), footer = document.querySelector<HTMLElement>("footer");
    const oldMain = main?.inert, oldFooter = footer?.inert;
    if (main) main.inert = true; if (footer) footer.inert = true;
    document.documentElement.classList.add("menu-locked");
    const frame = requestAnimationFrame(() => menuRef.current?.querySelector<HTMLButtonElement>("[data-nav-search]")?.focus());
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); closeMobile(); }
      if (e.key !== "Tab") return;
      const items = Array.from(menuRef.current?.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),summary,input') || []).filter((el) => el.getClientRects().length && !el.closest("[inert]"));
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
  }, [mobile,closeMobile]);
  useEffect(() => {
    const media = matchMedia("(min-width: 1280px)");
    const resize = () => { setOpen(null); if (media.matches) { setMobile(false); setMobileGroup(null); } };
    media.addEventListener("change", resize); return () => media.removeEventListener("change", resize);
  }, []);
  const openKeyboardMenu = (e: React.KeyboardEvent<HTMLButtonElement>, g: NavGroup) => {
    if (e.key !== "ArrowDown") return;
    e.preventDefault(); triggerRef.current = e.currentTarget; show(g.label);
    requestAnimationFrame(() => headerRef.current?.querySelector<HTMLElement>("#psf-navigation a")?.focus());
  };

  const feature = current?.featured ?? current?.columns?.find(column => column.featured)?.featured;
  const brandNames = siteName === "Pakistan Strategic Forum";
  const searchLabel = nav.some(group => pathOf(group.href) === "/research") ? "Search articles, reports, research" : "Search articles, reports and news";
  return <>
    <div data-public-utility className="bg-brand-900 text-white/85 text-[13px]" inert={mobile||undefined}>
      <div className="container-site h-10 flex items-center gap-4">
        <div className="flex items-center gap-4 flex-1 min-w-0">
          {(copy?.utilityLeft||[{label:'Global Watch',href:'/global-watch'}]).map(a=><Link key={a.href} href={a.href} className="flex h-10 items-center gap-2 shrink-0 font-medium text-white hover:text-mint-300"><Globe2 className="size-4" aria-hidden/>{a.label}</Link>)}
          {headlines.length > 0 && <div className="relative flex-1 min-w-0 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_24px,#000_calc(100%-24px),transparent)]" aria-label="Latest newsroom updates">
            <div className={clsx("flex w-max gap-8", headlines.length > 1 && "animate-marquee hover:[animation-play-state:paused] focus-within:[animation-play-state:paused]")}>
              {(headlines.length > 1 ? [...headlines, ...headlines] : headlines).map((item, index) => (
                <Link key={item.slug+"-"+index} href={"/newsroom/"+item.slug} data-newsroom-slug={item.slug} title={[item.location,item.headline].filter(Boolean).join(" · ")}
                  aria-hidden={index >= headlines.length || undefined} tabIndex={index >= headlines.length ? -1 : undefined}
                  className="flex items-center gap-2 whitespace-nowrap hover:text-white">
                  <span className={clsx("size-1.5 rounded-full", item.breaking ? "bg-[#ff8a80]" : "bg-white/50")} aria-hidden />
                  {item.location&&<strong className="font-semibold text-white">{item.location}</strong>}
                  <span className="text-white/60">{item.headline}</span>
                </Link>
              ))}
            </div>
          </div>}
        </div>
        <div className="hidden md:flex items-center gap-1 shrink-0"><ReaderTextSize compact/>{utilitySocial&&<><span className="w-px h-4 bg-white/20 mx-2" aria-hidden />{utilitySocial}</>}<span className="w-px h-4 bg-white/20 mx-2" aria-hidden />{(copy?.utilityRight||[{label:'Advertise',href:'/advertise'}]).map(a=><Link key={a.href} href={a.href} className="font-medium text-white hover:text-mint-300 px-1">{a.label}</Link>)}</div>
      </div>
    </div>
    <header ref={headerRef} data-public-header data-menu-open={mobile} inert={mobile||undefined}
      className={clsx("sticky top-0 z-40 bg-white/95 backdrop-blur-md transition-[transform,box-shadow] duration-300",
        scrolled ? "shadow-soft" : "shadow-[0_1px_0_var(--color-line)]", hidden && !mobile && !open && "-translate-y-full")}
      onFocusCapture={() => setHidden(false)}>
      <div className={clsx("container-site flex items-center gap-4 transition-[height] duration-300", scrolled ? "h-14 lg:h-16" : "h-16 lg:h-[76px]")}>
        <Link href={home} aria-label={siteName+", home"} className="flex items-center gap-3 shrink-0 xl:shrink min-w-0">
          <img src={logo||"/brand/psf-emblem-300.png"} srcSet={logoSrcSet} alt="" width={52} height={52} fetchPriority="high" sizes="52px"
            className={clsx("object-contain transition-all duration-300 shrink-0", scrolled ? "size-9 2xl:size-10" : "size-11 2xl:size-[52px]")} />
          <span className="font-serif font-semibold text-ink-900 leading-[1.05] text-[17px] 2xl:text-[19px] max-w-[min(54vw,224px)] [overflow-wrap:anywhere]">
            {brandNames ? <>Pakistan<br className="sm:hidden xl:inline 2xl:hidden" /> Strategic Forum</> : siteName}
          </span>
        </Link>
        <nav className="hidden xl:flex shrink-0 items-center gap-0 2xl:gap-0.5 mx-auto" aria-label="Primary" onPointerLeave={event => {
          if (mouse(event)) scheduleClose();
        }}>
          {nav.map(group => {
            const active = inGroup(pathname, group), expanded = open === group.label;
            return <div key={group.label} onPointerEnter={event => { if (mouse(event)) show(group.children ? group.label : null); }}>
              <div className={clsx("relative flex items-center h-10 rounded-full transition-colors", expanded ? "bg-brand-50 text-brand-800" : active ? "text-brand-800" : "text-ink-700 hover:text-brand-800 hover:bg-brand-50")}>
                <Link href={group.href} aria-current={active ? "page" : undefined}
                  className={clsx("h-10 inline-flex items-center text-[14.5px] 2xl:text-[15px] font-medium whitespace-nowrap", group.children ? "pl-2.5 2xl:pl-3 pr-0.5" : "px-2.5 2xl:px-3")}>
                  {group.label}
                </Link>
                {group.children && <button type="button" className="h-10 min-w-[24px] shrink-0 pr-2 2xl:pr-2.5 pl-0.5 grid place-items-center" aria-label={group.label+" menu"}
                  aria-expanded={expanded} aria-controls={expanded ? "psf-navigation" : undefined} onClick={event => {
                    triggerRef.current = event.currentTarget;
                    expanded ? close() : show(group.label);
                  }} onKeyDown={event => openKeyboardMenu(event, group)}>
                  <ChevronDown className={clsx("size-3.5 2xl:size-4 transition-transform", expanded && "rotate-180")} aria-hidden />
                </button>}
                {active && !expanded && <span aria-hidden className="absolute left-3 right-3 -bottom-1 h-0.5 rounded-full bg-brand-700" />}
              </div>
            </div>;
          })}
        </nav>
        <div className="ml-auto xl:ml-0 flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button ref={searchRef} type="button" className="inline-flex size-11 max-md:min-h-[44px] max-md:min-w-[44px] items-center justify-center rounded-full text-ink-700 hover:bg-brand-50 md:h-10 md:w-auto md:gap-2 md:pl-3 md:pr-2 md:bg-canvas md:ring-1 md:ring-line md:text-ink-500 md:hover:ring-brand-300 hover:text-brand-800 transition" aria-label="Search" title="Search (press / or Ctrl K)" onClick={()=>{close();setMobile(false);searchRef.current?.focus();openSearch();}}>
            <Search className="size-5 md:size-[18px]" aria-hidden/><span className="hidden 2xl:inline text-sm">Search</span><kbd className="hidden 2xl:grid h-6 min-w-6 px-1.5 place-items-center rounded-md bg-white ring-1 ring-line text-[11px] font-semibold text-ink-500" aria-hidden>/</kbd>
          </button>
          <Link href={me?destination('/portal'):login} className="hidden sm:inline-flex items-center h-10 px-3 rounded-full font-medium text-[15px] text-brand-800 hover:bg-brand-50">{me?copy?.dashboardLabel||'My portal':copy?.signInLabel||'Sign in'}</Link>
          {copy?.writeAvailable!==false&&<Link href={copy?.writeHref||destination('/join')} className={btn("primary", "sm", "hidden sm:inline-flex h-10 px-4 rounded-full")}>{copy?.writeLabel||'Write for us'}</Link>}
          <button ref={toggleRef} type="button" className="xl:hidden size-11 min-h-[44px] min-w-[44px] grid place-items-center rounded-full text-ink-900 hover:bg-brand-50" aria-label="Open menu" aria-expanded={mobile} aria-controls="mobile-menu" onClick={()=>{close();setMobileGroup(nav.find(group=>pathOf(group.href)==="/topics")?.label??null);setMobile(true);}}><Menu className="size-6" aria-hidden/></button>
        </div>
      </div>
      {current&&<div id="psf-navigation" role="region" aria-label={current.label+" menu"}
        className="hidden xl:block absolute inset-x-0 top-full pt-3 animate-fade-in"
        onPointerEnter={event => { if (mouse(event)) cancelTimer(); }}
        onPointerLeave={event => { if (mouse(event)) scheduleClose(); }}>
        <div className="container-site">
          <div className="card shadow-pop ring-1 ring-line p-6 lg:p-8 grid grid-cols-12 gap-8 max-h-[calc(100dvh-9rem)] overflow-auto">
            <div className={feature ? "col-span-8" : "col-span-12"}>
              {current.columns ? <div className={clsx("grid gap-6", current.columns.length > 2 ? "grid-cols-4" : "grid-cols-2")}>
                {current.columns.map(column => <div key={column.href}>
                  <Link href={column.href} onClick={() => close()} className="group flex items-center gap-1.5 font-semibold text-ink-900 hover:text-brand-700 mb-3">
                    {column.label}<ArrowUpRight className="size-3.5 opacity-0 -translate-x-1 transition group-hover:opacity-100 group-hover:translate-x-0 shrink-0" aria-hidden />
                  </Link>
                  <ul className="space-y-1" role="list">{column.children.map(item => <li key={item.href}>
                    <Link href={item.href} onClick={() => close()} className="block rounded-lg px-2 py-1.5 -mx-2 text-[15px] text-ink-600 hover:bg-brand-50 hover:text-brand-800">{item.label}</Link>
                  </li>)}</ul>
                </div>)}
              </div> : <ul className="grid gap-2 grid-cols-2" role="list">
                {current.children?.map(item => <li key={item.href}>
                  <Link href={item.href} onClick={() => close()} className="group flex items-start gap-3 rounded-xl p-3 hover:bg-brand-50">
                    <span className="mt-0.5 size-8 shrink-0 grid place-items-center rounded-lg bg-brand-100 text-brand-800"><ArrowRight className="size-4" aria-hidden /></span>
                    <span><span className="block font-semibold text-ink-900 group-hover:text-brand-800">{item.label}</span>{item.description&&<span className="block text-sm text-ink-500">{item.description}</span>}</span>
                  </Link>
                </li>)}
              </ul>}
            </div>
            {feature&&<Link href={feature.href} onClick={() => close()} className="col-span-4 group relative overflow-hidden rounded-2xl min-h-56 flex">
              {feature.image ? <img src={feature.image} srcSet={feature.imageSrcSet} alt="" sizes="400px" className="absolute inset-0 size-full object-cover" loading="lazy" /> : <Cover seed={14} dark className="absolute inset-0" />}
              <span className="absolute inset-0 bg-linear-to-t from-brand-950/95 via-brand-950/40 to-transparent" />
              <span className="relative mt-auto p-5">
                <span className="eyebrow text-mint-300">{feature.kicker}</span>
                <span className="block mt-2 font-serif text-xl leading-snug font-semibold text-white group-hover:underline decoration-mint-300 underline-offset-4">{feature.title}</span>
              </span>
            </Link>}
          </div>
        </div>
      </div>}
    </header>
      {mobile&&<div id="mobile-menu" ref={menuRef} className="fixed inset-0 z-50 xl:hidden" role="dialog" aria-modal="true" aria-label="Menu">
        <div className="absolute inset-0 bg-ink-900/50 animate-fade-in" aria-hidden onClick={closeMobile}/>
        <div className="absolute inset-y-0 right-0 w-full max-w-[420px] bg-white flex flex-col shadow-pop animate-fade-in">
          <div className="h-16 px-4 flex items-center justify-between gap-3 border-b border-line shrink-0"><Link href={home} className="flex items-center gap-2.5 min-w-0 text-ink-900"><img src={logo||'/brand/psf-emblem-300.png'} alt="" width={40} height={40} className="size-10 shrink-0"/><span className="font-serif leading-tight font-semibold min-w-0 max-w-52 [overflow-wrap:anywhere]">{siteName}</span></Link><button type="button" onClick={closeMobile} aria-label="Close menu" className="size-11 min-h-[44px] min-w-[44px] shrink-0 grid place-items-center rounded-full hover:bg-brand-50"><X className="size-6" aria-hidden/></button></div>
          <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4" aria-label="Mobile main" onClick={e=>{if((e.target as HTMLElement).closest('a'))setMobile(false);}}>
            <button type="button" data-nav-search className="w-full flex items-center gap-3 min-h-12 px-4 rounded-xl bg-canvas ring-1 ring-line text-ink-500 mb-4 text-left" onClick={() => {
              setMobile(false);
              requestAnimationFrame(() => { searchRef.current?.focus(); openSearch(); });
            }}><Search className="size-5 shrink-0" aria-hidden />{searchLabel}</button>
            <ul className="space-y-1" role="list">{nav.map(g=>{const expanded=mobileGroup===g.label,id='mobile-'+g.label.toLowerCase().replaceAll(' ','-');return <li key={g.label} className="rounded-2xl overflow-hidden">{g.children?<button type="button" onClick={()=>setMobileGroup(expanded?null:g.label)} aria-expanded={expanded} aria-controls={id} className={'w-full flex items-center justify-between min-h-14 px-4 rounded-2xl text-[17px] font-semibold '+(expanded?'bg-brand-50 text-brand-800':'text-ink-900')}>{g.label}<ChevronDown className={'size-5 transition-transform '+(expanded?'rotate-180':'')} aria-hidden/></button>:<Link href={g.href} aria-current={inGroup(pathname,g)?'page':undefined} className="flex items-center min-h-14 px-4 rounded-2xl text-[17px] font-semibold text-ink-900 hover:bg-brand-50">{g.label}</Link>}{g.children&&<div id={id} hidden={!expanded} className="px-2 pb-3 pt-1"><Link href={g.href} className="flex items-center justify-between px-3 py-2.5 min-h-11 mb-1 rounded-xl font-semibold text-brand-800 hover:bg-brand-50">Go to {g.label}<ArrowRight className="size-4" aria-hidden/></Link>{g.columns?g.columns.map(column=><div key={column.href} className="mb-2"><Link href={column.href} className="flex items-center justify-between px-3 py-2.5 min-h-11 rounded-xl font-semibold text-ink-900 hover:bg-brand-50"><span className="inline-flex items-center gap-2">{column.icon&&<img src={column.icon} alt="" width={24} height={24} className="size-6 object-contain shrink-0" loading="lazy"/>}{column.label}</span><ArrowRight className="size-4 text-brand-700" aria-hidden/></Link><div className="flex flex-wrap gap-2 px-3 pb-1">{column.children.map(item=><Link key={item.href} href={item.href} className="h-9 px-3.5 inline-flex items-center rounded-full bg-canvas ring-1 ring-line text-sm font-medium text-ink-700 gap-2">{item.icon&&<img src={item.icon} alt="" width={20} height={20} className="size-5 object-contain shrink-0" loading="lazy"/>}{item.label}</Link>)}</div></div>):g.children.map(item=><Link key={item.href} href={item.href} className="block px-3 py-3 min-h-11 rounded-xl hover:bg-brand-50"><span className="block font-semibold text-ink-900">{item.label}</span>{item.description&&<span className="block text-sm text-ink-500 mt-1">{item.description}</span>}</Link>)}</div>}</li>;})}</ul>
            <div className="mt-6 pt-5 border-t border-line flex flex-wrap items-center justify-between gap-3"><span className="text-sm text-ink-500">Reading text size</span><ReaderTextSize/></div>
            {utilitySocial&&<div className="mt-5 flex items-center justify-between gap-3"><span className="text-sm text-ink-500">Follow us</span>{utilitySocial}</div>}
            <Link href="/advertise" className="mt-5 flex items-center justify-between min-h-12 px-4 rounded-xl bg-canvas text-[15px] text-ink-700">Advertise with us<ArrowRight className="size-4" aria-hidden/></Link>
          </nav>
          <div className={'p-4 border-t border-line grid gap-3 shrink-0 pb-[max(1rem,env(safe-area-inset-bottom))] '+(copy?.writeAvailable===false?'grid-cols-1':'grid-cols-2')} onClick={e=>{if((e.target as HTMLElement).closest('a'))setMobile(false);}}><Link href={me?destination('/portal'):login} className={btn("secondary", "lg", "w-full")}>{me?copy?.dashboardLabel||'My portal':copy?.signInLabel||'Sign in'}</Link>{copy?.writeAvailable!==false&&<Link href={copy?.writeHref||destination('/join')} className={btn("primary", "lg", "w-full")}>{copy?.writeLabel||'Write for us'}</Link>}</div>
        </div>
      </div>}
    </>;
}
