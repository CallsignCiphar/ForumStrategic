"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronDown, Globe2, Menu, Search, X } from "lucide-react";
import { openSearch } from "./SearchLauncher";
import { ReaderTextSize } from "./ReaderTextSize";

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
export function Header({ logo,logoSrcSet,copy,nav, home = "/", date,siteName="Pakistan Strategic Forum",utilitySocial=null,headlines=[] }: {headlines?:{slug:string;headline:string;location?:string|null}[]; logo?:string;logoSrcSet?:string;copy?:HeaderCopy;nav: NavGroup[]; home?: string; date?: string;siteName?:string;utilitySocial?:React.ReactNode }) {
  const pathname = usePathname() || "/";
  const query = useSearchParams()?.toString() || "";
  const [open, setOpen] = useState<string | null>(null);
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
  const closeMobile = useCallback(() => { setMobile(false); requestAnimationFrame(() => toggleRef.current?.focus()); }, []);
  const mouse = (e: React.PointerEvent) => e.pointerType === "mouse";

  useEffect(() => {
    const updateReturnTo = () => setReturnTo(window.location.href);
    updateReturnTo(); cancelTimer(); setOpen(null); setMobile(false);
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
    requestAnimationFrame(() => headerRef.current?.querySelector<HTMLElement>("#psf-navigation button,#psf-navigation a")?.focus());
  };

  const feature=current?.featured||current?.columns?.find(column=>column.featured)?.featured;
  return <>
    <div data-public-utility className="bg-brand-900 text-white/85 text-[13px]" inert={mobile||undefined}>
      <div className="container-site min-h-11 flex items-center gap-4">
        <div className="flex items-center gap-4 flex-1 min-w-0">
          {(copy?.utilityLeft||[{label:'Global Watch',href:'/global-watch'}]).map(a=><Link key={a.href} href={a.href} className="inline-flex items-center gap-2 min-h-11 shrink-0 font-medium text-white hover:text-mint-300"><Globe2 className="size-4" aria-hidden/>{a.label}</Link>)}
          {headlines.length>0&&<div className="hidden sm:flex min-w-0 overflow-hidden items-center gap-6" aria-label="Latest newsroom updates">{headlines.slice(0,2).map((item,index)=><Link key={item.slug} data-newsroom-slug={item.slug} href={'/newsroom/'+item.slug} title={[item.location,item.headline].filter(Boolean).join(' · ')} className={'min-w-0 flex-1 basis-0 overflow-hidden items-center gap-2 min-h-11 hover:text-white '+(index?'hidden xl:flex border-l border-white/20 pl-5':'flex')}>{item.location&&<strong className="min-w-0 max-w-28 shrink truncate text-white">{item.location}</strong>}<span className="min-w-0 truncate flex-1">{item.headline}</span></Link>)}</div>}
        </div>
        <div className="hidden md:flex items-center gap-3 shrink-0"><ReaderTextSize/>{utilitySocial}{(copy?.utilityRight||[{label:'Advertise',href:'/advertise'}]).map(a=><Link key={a.href} href={a.href} className="inline-flex items-center min-h-11 font-medium text-white hover:text-mint-300">{a.label}</Link>)}</div>
      </div>
    </div>
    <header ref={headerRef} className="sticky top-0 z-50 bg-white border-b border-line" data-public-header data-menu-open={mobile} onPointerLeave={e=>{if(mouse(e))schedule(null,180);}} onPointerEnter={e=>{if(mouse(e))cancelTimer();}}>
      <div className="container-site h-[72px] sm:h-[76px] flex items-center gap-5 2xl:gap-8" inert={mobile||undefined}>
        <Link href={home} aria-label={siteName+', home'} className="flex items-center gap-2.5 sm:gap-3 min-w-0 text-brand-800">
          <img src={logo||'/brand/psf-emblem-300.png'} srcSet={logoSrcSet} alt="" width={48} height={48} fetchPriority="high" sizes="48px" className="size-10 sm:size-12 object-contain shrink-0"/>
          <span className="font-serif font-semibold text-[17px] sm:text-xl leading-[1.08] tracking-[-0.01em] min-w-0 max-w-[160px] sm:max-w-none [overflow-wrap:anywhere]">{siteName}</span>
        </Link>
        <nav className="hidden xl:flex items-center justify-center flex-1 gap-0.5 2xl:gap-1" aria-label="Main">{nav.map(g=><div key={g.label} onPointerEnter={e=>{if(mouse(e))schedule(g.children?g.label:null,120);}} className={'flex items-center rounded-full h-11 '+(open===g.label||inGroup(pathname,g)?'bg-brand-50 text-brand-800':'text-ink-700 hover:bg-brand-50 hover:text-brand-800')}>
          <Link href={g.href} aria-current={inGroup(pathname,g)?'page':undefined} className={'inline-flex items-center h-11 text-[14.5px] 2xl:text-[15px] font-medium whitespace-nowrap '+(g.children?'pl-2.5 2xl:pl-3 pr-0.5':'px-2.5 2xl:px-3')}>{g.label}</Link>
          {g.children&&<button type="button" className="min-w-8 h-11 pl-0.5 pr-2 grid place-items-center rounded-r-full" aria-label={g.label+' menu'} aria-expanded={open===g.label} aria-controls="psf-navigation" onClick={e=>{triggerRef.current=e.currentTarget;open===g.label?close():show(g.label);}} onKeyDown={e=>openKeyboardMenu(e,g)}><ChevronDown className={'size-4 transition-transform '+(open===g.label?'rotate-180':'')} aria-hidden/></button>}
        </div>)}</nav>
        <div className="ml-auto xl:ml-0 flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button ref={searchRef} type="button" className="size-11 grid place-items-center rounded-full bg-canvas text-ink-600 ring-1 ring-line hover:text-brand-800 hover:ring-brand-300" aria-label="Search" title="Search (/ or Ctrl K)" onClick={()=>{close();setMobile(false);searchRef.current?.focus();openSearch();}}><Search className="size-5" aria-hidden/></button>
          <Link href={me?destination('/portal'):login} className="hidden sm:inline-flex items-center min-h-11 px-3 rounded-full font-medium text-[15px] text-brand-800 hover:bg-brand-50">{me?copy?.dashboardLabel||'My portal':copy?.signInLabel||'Sign in'}</Link>
          {copy?.writeAvailable!==false&&<Link href={copy?.writeHref||destination('/join')} className="hidden sm:inline-flex min-h-11 items-center justify-center rounded-full px-4 bg-brand-800 text-white font-medium text-[15px] hover:bg-brand-700">{copy?.writeLabel||'Write for us'}</Link>}
          <button ref={toggleRef} type="button" className="xl:hidden size-11 grid place-items-center rounded-full text-ink-900 hover:bg-brand-50" aria-label="Open menu" aria-expanded={mobile} aria-controls="mobile-menu" onClick={()=>{close();setMobile(true);}}><Menu className="size-6" aria-hidden/></button>
        </div>
      </div>
      {current&&<>
        <div className="hidden xl:block fixed inset-x-0 bottom-0 bg-ink-900/25 z-40" style={{top:menuTop}} aria-hidden onClick={()=>close()}/>
        <div id="psf-navigation" role="region" aria-label={current.label+' menu'} className="hidden xl:block fixed inset-x-0 z-50 pt-3 pb-6 overflow-y-auto" style={{top:menuTop,maxHeight:`calc(100dvh - ${menuTop}px)`}}>
          <div className="container-site"><div className="card shadow-pop p-6 lg:p-8 grid grid-cols-12 gap-8">
            <div className={feature?'col-span-8':'col-span-12'}>
              {current.columns?<div className={'grid gap-6 '+(current.columns.length>2?'grid-cols-4':'grid-cols-2')}>{current.columns.map(column=><div key={column.href}><Link href={column.href} className="inline-flex items-center gap-2 min-h-11 font-semibold text-ink-900 hover:text-brand-700">{column.icon&&<img src={column.icon} alt="" width={24} height={24} className="size-6 rounded-lg object-contain shrink-0" loading="lazy"/>}{column.label}<ArrowRight className="size-3.5" aria-hidden/></Link><ul className="mt-2 space-y-1" role="list">{column.children.map(item=><li key={item.href}><Link href={item.href} className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 -mx-2 min-h-11 text-[15px] text-ink-600 hover:bg-brand-50 hover:text-brand-800"><span className="inline-flex items-center gap-2">{item.icon&&<img src={item.icon} alt="" width={20} height={20} className="size-5 object-contain shrink-0" loading="lazy"/>}{item.label}</span>{typeof item.count==='number'&&<span className="text-xs tabular-nums">{item.count}</span>}</Link></li>)}</ul></div>)}</div>:<ul className="grid grid-cols-2 gap-3" role="list">{current.children?.map(item=><li key={item.href}><Link href={item.href} className="group flex items-start gap-3 rounded-xl p-3 hover:bg-brand-50"><span className="mt-0.5 size-8 shrink-0 grid place-items-center rounded-lg bg-brand-100 text-brand-800"><ArrowRight className="size-4" aria-hidden/></span><span><span className="block font-semibold text-ink-900">{item.label}</span>{item.description&&<span className="block text-sm text-ink-500 mt-1">{item.description}</span>}</span></Link></li>)}</ul>}
              <Link href={current.href} className="inline-flex min-h-11 items-center gap-2 mt-6 pt-4 border-t border-line text-sm font-semibold text-brand-800">Browse all {current.label.toLowerCase()}<ArrowRight className="size-4" aria-hidden/></Link>
            </div>
            {feature&&<Link href={feature.href} className="col-span-4 group relative overflow-hidden rounded-2xl min-h-56 flex bg-brand-900"><span className="absolute inset-0">{feature.image&&<img src={feature.image} srcSet={feature.imageSrcSet} alt="" width={400} height={300} sizes="400px" className="size-full object-cover" loading="lazy"/>}</span><span className="absolute inset-0 bg-linear-to-t from-brand-950/95 via-brand-950/50 to-transparent"/><span className="relative mt-auto p-5"><span className="eyebrow text-mint-300">{feature.kicker}</span><span className="block mt-2 font-serif text-xl leading-snug font-semibold text-white group-hover:underline decoration-mint-300 underline-offset-4">{feature.title}</span>{feature.meta&&<span className="block mt-3 text-sm text-white/70">{feature.meta}</span>}</span></Link>}
          </div></div>
        </div>
      </>}
      {mobile&&<div id="mobile-menu" ref={menuRef} className="fixed inset-0 z-60 xl:hidden" role="dialog" aria-modal="true" aria-label="Menu">
        <div className="absolute inset-0 bg-ink-900/50" aria-hidden onClick={closeMobile}/>
        <div className="absolute inset-y-0 right-0 w-full max-w-[420px] bg-white flex flex-col shadow-pop">
          <div className="min-h-18 px-4 flex items-center justify-between gap-3 border-b border-line shrink-0"><Link href={home} className="flex items-center gap-2.5 min-w-0 text-brand-800"><img src={logo||'/brand/psf-emblem-300.png'} alt="" width={40} height={40} className="size-10 shrink-0"/><span className="font-serif text-[17px] leading-tight font-semibold min-w-0 max-w-52 [overflow-wrap:anywhere]">{siteName}</span></Link><button type="button" onClick={closeMobile} aria-label="Close menu" className="size-11 shrink-0 grid place-items-center rounded-full hover:bg-brand-50"><X className="size-6" aria-hidden/></button></div>
          <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4" aria-label="Mobile main" onClick={e=>{if((e.target as HTMLElement).closest('a'))setMobile(false);}}>
            <button type="button" data-nav-search className="w-full flex items-center gap-3 min-h-12 px-4 rounded-xl bg-canvas ring-1 ring-line text-ink-500 mb-4 text-left" onClick={()=>{setMobile(false);searchRef.current?.focus();openSearch();}}><Search className="size-5 shrink-0" aria-hidden/>Search articles and publications</button>
            <ul className="space-y-1" role="list">{nav.map(g=>{const expanded=mobileGroup===g.label,id='mobile-'+g.label.toLowerCase().replaceAll(' ','-');return <li key={g.label} className="rounded-2xl overflow-hidden">{g.children?<button type="button" onClick={()=>setMobileGroup(expanded?null:g.label)} aria-expanded={expanded} aria-controls={id} className={'w-full flex items-center justify-between min-h-14 px-4 rounded-2xl text-[17px] font-semibold '+(expanded?'bg-brand-50 text-brand-800':'text-ink-900')}>{g.label}<ChevronDown className={'size-5 transition-transform '+(expanded?'rotate-180':'')} aria-hidden/></button>:<Link href={g.href} aria-current={inGroup(pathname,g)?'page':undefined} className="flex items-center min-h-14 px-4 rounded-2xl text-[17px] font-semibold text-ink-900 hover:bg-brand-50">{g.label}</Link>}{g.children&&<div id={id} hidden={!expanded} className="px-2 pb-3 pt-1"><Link href={g.href} className="flex items-center justify-between px-3 py-2.5 min-h-11 mb-1 rounded-xl font-semibold text-brand-800 hover:bg-brand-50">Go to {g.label}<ArrowRight className="size-4" aria-hidden/></Link>{g.columns?g.columns.map(column=><div key={column.href} className="mb-2"><Link href={column.href} className="flex items-center justify-between px-3 py-2.5 min-h-11 rounded-xl font-semibold text-ink-900 hover:bg-brand-50"><span className="inline-flex items-center gap-2">{column.icon&&<img src={column.icon} alt="" width={24} height={24} className="size-6 object-contain shrink-0" loading="lazy"/>}{column.label}</span><ArrowRight className="size-4 text-brand-700" aria-hidden/></Link><div className="flex flex-wrap gap-2 px-3 pb-1">{column.children.map(item=><Link key={item.href} href={item.href} className="min-h-11 px-3.5 inline-flex items-center rounded-full bg-canvas ring-1 ring-line text-sm text-ink-700 gap-2">{item.icon&&<img src={item.icon} alt="" width={20} height={20} className="size-5 object-contain shrink-0" loading="lazy"/>}{item.label}</Link>)}</div></div>):g.children.map(item=><Link key={item.href} href={item.href} className="block px-3 py-3 min-h-11 rounded-xl hover:bg-brand-50"><span className="block font-semibold text-ink-900">{item.label}</span>{item.description&&<span className="block text-sm text-ink-500 mt-1">{item.description}</span>}</Link>)}</div>}</li>;})}</ul>
            <div className="mt-6 pt-5 border-t border-line flex flex-wrap items-center justify-between gap-3"><span className="text-sm text-ink-500">Reading text size</span><ReaderTextSize/></div>
            {utilitySocial&&<div className="mt-5 flex items-center justify-between gap-3"><span className="text-sm text-ink-500">Follow us</span>{utilitySocial}</div>}
            <Link href="/advertise" className="mt-5 flex items-center justify-between min-h-12 px-4 rounded-xl bg-canvas text-[15px] text-ink-700">Advertise with us<ArrowRight className="size-4" aria-hidden/></Link>
          </nav>
          <div className={'p-4 border-t border-line grid gap-3 shrink-0 pb-[max(1rem,env(safe-area-inset-bottom))] '+(copy?.writeAvailable===false?'grid-cols-1':'grid-cols-2')} onClick={e=>{if((e.target as HTMLElement).closest('a'))setMobile(false);}}><Link href={me?destination('/portal'):login} className="min-h-12 rounded-xl ring-1 ring-line-strong flex items-center justify-center px-3 text-sm font-semibold text-brand-800">{me?copy?.dashboardLabel||'My portal':copy?.signInLabel||'Sign in'}</Link>{copy?.writeAvailable!==false&&<Link href={copy?.writeHref||destination('/join')} className="min-h-12 rounded-xl bg-brand-800 flex items-center justify-center px-3 text-sm font-semibold text-white hover:bg-brand-700">{copy?.writeLabel||'Write for us'}</Link>}</div>
        </div>
      </div>}
    </header>
  </>;
}
