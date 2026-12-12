"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import clsx from "clsx";
import {
  Bell, ChevronLeft, CircleUserRound, ClipboardCheck, ExternalLink, FileText, GraduationCap,
  Images, LayoutDashboard, LogOut, Menu, MoreHorizontal, PenLine, ScrollText, Search, Shield,
  ShieldCheck, Users, X, type LucideIcon,
} from "lucide-react";
import type { AdminAction } from "@psf/contracts";
import { accountApi, type AccountUser } from "@/lib/auth-client";
import { hasContributorWorkspace } from "@/lib/roles";
import { ContributorTools } from "./ContributorTools";
import { AdminNavigation, adminPageTitle, adminNavigation } from "./AdminNavigation";
import { AdminSearchDialog, AdminTools } from "./AdminTools";
import { NotificationBell } from "./Notifications";
import { WorkspaceAccountMenu } from "./WorkspaceAccountMenu";
import { Toaster } from "@/components/proto/toast";

type NavItem = { label: string; href: string; icon: LucideIcon; permission?: string; active?: boolean; badge?: number };
const portalNav: NavItem[] = [
  { label: "Overview", href: "/portal", icon: LayoutDashboard },
  { label: "My Articles", href: "/portal/articles", icon: FileText, permission: "articles.submit" },
  { label: "My Reports", href: "/portal/reports", icon: ScrollText, permission: "reports.submit" },
  { label: "My Research", href: "/portal/research", icon: GraduationCap, permission: "research.submit" },
  { label: "My Contributions", href: "/portal/contributions", icon: Images, permission: "gallery.submit" },
  { label: "Reviews", href: "/portal/reviews", icon: ClipboardCheck, permission: "research.review" },
  { label: "Co-authored work", href: "/portal/coauthors", icon: Users, permission: "submission.own" },
  { label: "Notifications", href: "/portal/notifications", icon: Bell },
  { label: "Profile", href: "/portal/profile", icon: CircleUserRound },
  { label: "Account", href: "/portal/account", icon: ShieldCheck },
];
const portalShortcuts = [
  ["/portal", "Home"], ["/portal/articles", "Articles"], ["/portal/contributions", "Photos"],
  ["/portal/research", "Research"], ["/portal/reviews", "Reviews"], ["/portal/reports", "Reports"],
  ["/portal/notifications", "Notifications"], ["/portal/profile", "Profile"],
] as const;
const matches = (path: string, target: string) =>
  path === target || !["/portal", "/admin"].includes(target) && path.startsWith(target + "/");

const ActionCountsContext = createContext<AdminAction[]>([]);
export const useAdminActionCounts = () => useContext(ActionCountsContext);

const railLink = "group flex h-10 items-center gap-3 rounded-xl px-3 text-[14px] font-medium transition";
const footLink = "flex h-10 w-full items-center gap-3 rounded-xl px-3 text-[14px] text-white/70 hover:bg-white/8 hover:text-white";

function portalPageTitle(path: string, items: NavItem[]) {
  const editor = path.match(/^\/portal\/(articles|reports|research)\/(?:new|[^/]+\/edit)$/);
  const detail = path.match(/^\/portal\/(articles|reports|research)\/[^/]+$/);
  if (path === "/portal/contributions/upload") return "Upload a photo";
  if (/^\/portal\/contributions\/[^/]+\/submitted$/.test(path)) return "Submitted";
  if (path.startsWith("/portal/contributions/")) return "Contribution";
  if (/^\/portal\/(articles|reports|research)\/[^/]+\/submitted$/.test(path)) return "Submitted";
  if (editor) return editor[1] === "articles" ? "Article editor" : editor[1] === "reports" ? "Report editor" : "Submit research";
  if (path.startsWith("/portal/reviews/")) return "Review workspace";
  if (detail) return detail[1] === "articles" ? "Article view" : detail[1] === "reports" ? "Report view" : "Research detail";
  if (path === "/portal/profile/preview") return "Public profile preview";
  if (path === "/portal/notifications/preferences") return "Notification preferences";
  if (path.startsWith("/portal/publications/")) return "Published work";
  if (path === "/portal/apply-role") return "Apply for a role";
  if (path === "/portal/application") return "Your application";
  return items.find(item => matches(path, item.href))?.label ?? "Overview";
}

function PortalNavigation({ items, path, collapsed, onNavigate }: { items: NavItem[]; path: string; collapsed: boolean; onNavigate: () => void }) {
  const groups = [
    { label: "", items: items.filter(item => item.href === "/portal") },
    { label: "My work", items: items.filter(item => item.permission || item.href === "/portal/application") },
    { label: "You", items: items.filter(item => ["/portal/notifications", "/portal/profile", "/portal/account"].includes(item.href)) },
  ];
  return (
    <nav aria-label="Workspace" className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-3 py-3 [scrollbar-width:none]">
      {groups.filter(group => group.items.length > 0).map(group => (
        <div key={group.label}>
          {group.label && !collapsed && <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/50">{group.label}</p>}
          <ul className="space-y-0.5">
            {group.items.map(item => {
              const active = matches(path, item.href);
              return (
                <li key={item.href}>
                  <Link prefetch={false} href={item.href} onClick={onNavigate} aria-label={item.label} title={collapsed ? item.label : undefined} aria-current={active ? "page" : undefined}
                    className={clsx(railLink, active ? "bg-white text-brand-900 shadow-soft" : "text-white/75 hover:bg-white/8 hover:text-white")}>
                    <item.icon className={clsx("size-[18px] shrink-0", active ? "text-brand-700" : "text-white/55 group-hover:text-white")} aria-hidden />
                    {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function adminShortcuts(user: AccountUser, path: string, counts: AdminAction[]): NavItem[] {
  const permitted = adminNavigation(user);
  const contentPaths = ["/admin/articles", "/admin/reports", "/admin/research", "/admin/gallery", "/admin/newsroom", "/admin/fact-checks"];
  const first = (paths: string[]) => permitted.find(item => paths.includes(item.href));
  const content = first(contentPaths);
  const people = first(["/admin/users", "/admin/roles"]);
  const inbox = first(["/admin/inbox"]);
  const fallback = permitted.find(item => item.href !== "/admin");
  const count = (key: string) => counts.find(action => action.key === key)?.count;
  const items: (NavItem | undefined)[] = [
    user.permissions.includes("dashboard.view") ? { label: "Home", href: "/admin", icon: LayoutDashboard } : fallback && { label: fallback.label, href: fallback.href, icon: fallback.icon },
    content && { label: "Content", href: content.href, icon: FileText, active: contentPaths.some(href => matches(path, href)), badge: count("articles") },
    people && { label: "People", href: people.children?.[0]?.href ?? people.href, icon: Users, active: ["/admin/users", "/admin/roles", "/admin/applications"].some(href => matches(path, href)), badge: count("applications") },
    inbox && { label: inbox.label, href: inbox.href, icon: inbox.icon, badge: count("inbox") },
  ];
  const shortcuts: NavItem[] = [];
  for (const item of items) {
    if (item && !shortcuts.some(shortcut => shortcut.href === item.href)) {
      shortcuts.push(item);
    }
  }
  return shortcuts;
}

export function WorkspaceShell({
  user, brand = { name: "Pakistan Strategic Forum", logo: "/brand/psf-emblem-300.png" },
  admin = false, restricted = false, canAdmin = false, researchEnabled = false, children,
}: {
  user: AccountUser;
  brand?: { name: string; logo: string };
  admin?: boolean;
  restricted?: boolean;
  canAdmin?: boolean;
  researchEnabled?: boolean;
  children: ReactNode;
}) {
  const [actionCounts, setActionCounts] = useState<AdminAction[]>([]);
  const [open, setOpen] = useState(false);
  const [searchTrigger, setSearchTrigger] = useState<HTMLElement | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [error, setError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const path = usePathname();
  const search = useSearchParams();
  const errorRef = useRef<HTMLParagraphElement>(null);
  const activeMenuTrigger = useRef<HTMLButtonElement>(null);
  const side = useRef<HTMLElement>(null);

  const setupRequired = !!user.mfaRecoveryPending || user.mfaRequired && !user.mfaEnabled;
  const nav = setupRequired ? portalNav.filter(item => item.href === "/portal/account")
    : restricted ? [{ label: "Application", href: "/portal/application", icon: ClipboardCheck }, ...portalNav.filter(item => item.href === "/portal/account")]
    : portalNav.filter(item => (researchEnabled || !["/portal/research", "/portal/reviews"].includes(item.href))
      && (!item.permission || user.permissions.includes(item.permission)));
  const mobileItems = admin ? adminShortcuts(user, path, actionCounts)
    : portalShortcuts.flatMap(([href, label]) => {
      const item = nav.find(option => option.href === href);
      return item ? [{ ...item, label }] : [];
    }).slice(0, 4);
  const showMobileNavigation = !restricted && !setupRequired;
  const title = admin ? adminPageTitle(path, user) : portalPageTitle(path, nav);
  const kind = admin ? "admin" : "portal";

  useEffect(() => {
    if (!admin || restricted) return;
    let active = true;
    let request: AbortController | null = null;
    const update = async () => {
      if (document.hidden) return;
      request?.abort();
      const current = new AbortController();
      request = current;
      try {
        const result = await accountApi<{ items: AdminAction[] }>("/admin/actions", "GET", undefined, current.signal);
        if (active && !current.signal.aborted) setActionCounts(result.items);
      } catch {
        if (active && !current.signal.aborted) setActionCounts([]);
      }
    };
    void update();
    const timer = window.setInterval(update, 60000);
    window.addEventListener("focus", update);
    return () => {
      active = false;
      request?.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, [admin, restricted, path, user.id]);

  useEffect(() => { setOpen(false); }, [path, search]);
  useEffect(() => {
    const media = window.matchMedia("(min-width:1024px)");
    const change = () => { if (media.matches) setOpen(false); };
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    const trigger = activeMenuTrigger.current;
    document.body.style.overflow = "hidden";
    side.current?.querySelector<HTMLElement>("nav a, nav button")?.focus();
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
      if (event.key !== "Tab") return;
      const elements = Array.from(side.current?.querySelectorAll<HTMLElement>("a[href],button:not([disabled])") ?? [])
        .filter(element => element.getClientRects().length);
      const first = elements[0];
      const last = elements.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", key);
      trigger?.focus();
    };
  }, [open]);
  useEffect(() => { if (error && !open) errorRef.current?.focus(); }, [error, open]);

  function openMenu(event: MouseEvent<HTMLButtonElement>) {
    activeMenuTrigger.current = event.currentTarget;
    setCollapsed(false);
    setOpen(true);
  }

  async function signOut() {
    if (signingOut) return;
    setError("");
    setSigningOut(true);
    try {
      await accountApi("/auth/logout", "POST", {});
      window.location.assign("/sign-in");
    } catch (cause) {
      setOpen(false);
      setError((cause as Error).message);
      setSigningOut(false);
    }
  }

  return (
    <div className={clsx("workspace min-h-dvh bg-canvas", admin && "workspace-admin", showMobileNavigation && "workspace-has-mobile-nav", collapsed ? "lg:pl-[76px]" : "lg:pl-[272px]")}>
      <a className="skip-link" href="#main">Skip to main content</a>
      {open && <div className="fixed inset-0 z-[69] bg-ink-900/50 animate-fade-in lg:hidden" onClick={() => setOpen(false)} aria-hidden />}
      <aside ref={side} role={open ? "dialog" : undefined} aria-modal={open ? true : undefined}
        aria-label={admin ? "PSF Admin" : "Contributor portal"}
        className={clsx("fixed inset-y-0 left-0 z-[70] flex-col bg-brand-900 text-white lg:z-40", open ? "flex w-[min(320px,86vw)] rounded-r-[28px] shadow-pop animate-fade-in" : "hidden lg:flex", collapsed ? "lg:w-[76px]" : "lg:w-[272px]")}>
        <div className="group/brand relative flex h-[72px] shrink-0 items-center justify-between">
          <Link prefetch={false} href={admin ? "/admin" : "/portal"} className="flex h-full min-w-0 items-center gap-3 px-5"
            aria-label={`${brand.name}, ${admin ? "admin" : "contributor portal"} home`} onClick={() => setOpen(false)}>
            <Image src={brand.logo} alt="" width={38} height={38} className="size-[38px] shrink-0 rounded-full bg-white object-contain p-0.5" />
            {!collapsed && <span className="min-w-0 leading-tight"><span className="block wrap-break-word font-serif text-[15px] font-semibold text-white">{brand.name}</span><span className="block text-[12px] font-medium text-mint-300">{admin ? "Admin dashboard" : "Contributor portal"}</span></span>}
          </Link>
          <button type="button" className={clsx("absolute right-1 top-1 hidden size-6 place-items-center rounded-full bg-brand-800 text-white transition lg:grid", collapsed ? "" : "opacity-0 group-hover/brand:opacity-100 focus-visible:opacity-100")}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={() => setCollapsed(value => !value)}><ChevronLeft className={clsx("size-4", collapsed && "rotate-180")} aria-hidden /></button>
          {open && <button type="button" className="mr-3 grid size-10 shrink-0 place-items-center rounded-full hover:bg-white/10 lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X className="size-5" aria-hidden /></button>}
        </div>
        {admin
          ? <AdminNavigation user={user} counts={actionCounts} collapsed={collapsed} onExpand={() => setCollapsed(false)} onNavigate={() => setOpen(false)} />
          : <PortalNavigation items={nav} path={path} collapsed={collapsed} onNavigate={() => setOpen(false)} />}
        <div className="shrink-0 space-y-0.5 border-t border-white/10 p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          {admin && !restricted && <button type="button" className={clsx(footLink, "md:hidden")} onClick={() => {
            setOpen(false);
            setSearchTrigger(activeMenuTrigger.current);
          }}><Search className="size-[18px] shrink-0" aria-hidden />Search admin</button>}
          <Link prefetch={false} href="/" className={footLink} aria-label="View site"><ExternalLink className="size-[18px] shrink-0" aria-hidden />{!collapsed && "View site"}</Link>
          {admin
            ? hasContributorWorkspace(user) && <Link prefetch={false} href="/portal" className={footLink} aria-label="Contributor portal"><PenLine className="size-[18px] shrink-0" aria-hidden />{!collapsed && "Contributor portal"}</Link>
            : canAdmin && !restricted && <Link prefetch={false} href="/admin" className={footLink} aria-label="Admin"><Shield className="size-[18px] shrink-0" aria-hidden />{!collapsed && "Admin"}</Link>}
          <button type="button" className={footLink} disabled={signingOut} aria-busy={signingOut} aria-label={signingOut ? "Signing out" : "Sign out"} onClick={signOut}>
            <LogOut className="size-[18px] shrink-0" aria-hidden />{!collapsed && (signingOut ? "Signing out…" : "Sign out")}
          </button>
        </div>
      </aside>
      {admin && !restricted && searchTrigger && <AdminSearchDialog trigger={searchTrigger} onClose={() => setSearchTrigger(null)} />}

      <div inert={open || undefined}>
        <header className="workspace-topbar sticky top-0 z-20 border-b border-line bg-white/85 backdrop-blur-xl">
          <div className="flex h-16 w-full items-center gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8">
            <button type="button" onClick={openMenu} aria-label="Open workspace navigation" aria-expanded={open} className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-canvas lg:hidden"><Menu className="size-5" aria-hidden /></button>
            <span className="flex-1 truncate text-[16px] font-semibold lg:hidden" title={title}>{title}</span>
            {admin ? !restricted && <AdminTools user={user} onSearch={setSearchTrigger} /> : <>
              <span className="hidden flex-1 text-[17px] font-semibold lg:block">{title}</span>
              {!restricted && !setupRequired && <ContributorTools user={user} key={path} />}
            </>}
            {!restricted && <NotificationBell admin={admin} />}
            <WorkspaceAccountMenu user={user} admin={admin} canAdmin={canAdmin} restricted={restricted} signingOut={signingOut} onSignOut={signOut} />
          </div>
        </header>
        <main id="main" className={clsx("workspace-main max-w-[1440px] px-4 pt-5 pb-12 sm:px-6 sm:pt-8 lg:px-8", showMobileNavigation && "max-lg:pb-28")} tabIndex={-1}>
          {error && <p ref={errorRef} className="auth-error" role="alert" tabIndex={-1}>{error}</p>}
          <ActionCountsContext.Provider value={actionCounts}>{children}</ActionCountsContext.Provider><Toaster/>
        </main>
        {showMobileNavigation && <nav aria-label={admin ? "Admin shortcuts" : "Contributor shortcuts"} className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
          <ul className="grid h-16" style={{ gridTemplateColumns: `repeat(${mobileItems.length + 1}, minmax(0, 1fr))` }}>
            {mobileItems.map(item => {
              const active = item.active ?? matches(path, item.href.split("?")[0]);
              return (
                <li key={item.href}><Link prefetch={false} href={item.href} aria-current={active ? "location" : undefined}
                  className={clsx("flex h-full flex-col items-center justify-center gap-1 text-[11px] font-semibold", active ? "text-brand-800" : "text-ink-500")}>
                  <span className={clsx("relative grid h-8 w-14 place-items-center rounded-full transition", active && "bg-mint-100")}><item.icon className="size-5" aria-hidden />
                    {!!item.badge && <span className="absolute -top-0.5 right-2 grid h-4 min-w-4 place-items-center rounded-full bg-danger-700 px-1 text-[9px] text-white">{item.badge > 99 ? "99+" : item.badge}</span>}
                  </span>{item.label}
                </Link></li>
              );
            })}
            <li><button type="button" onClick={openMenu} aria-label="Open workspace menu" aria-expanded={open} className="flex h-full w-full flex-col items-center justify-center gap-1 text-[11px] font-semibold text-ink-500">
              <span className="grid h-8 w-14 place-items-center rounded-full"><MoreHorizontal className="size-5" aria-hidden /></span>Menu
            </button></li>
          </ul>
        </nav>}
      </div>
    </div>
  );
}
