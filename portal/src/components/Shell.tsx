"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { initials, SITE_URL, useApiStats } from "@/lib/shell-data";

const CMS_URL = (process.env.NEXT_PUBLIC_CMS_URL || "http://localhost:3003").replace(/\/+$/, "");
import { useSession } from "@/lib/session";
import { I } from "./Icons";
import { Avatar } from "./ui";

type NavItem = { href: string; label: string; icon: React.ReactNode; perm?: string; badge?: number };

const ROLE_LABEL: Record<string, string> = { super_admin: "Super admin", admin: "Admin", moderator: "Moderator", editor: "Editor", reviewer: "Reviewer", contributor: "Contributor", reader: "Reader" };
const ORDER = ["super_admin", "admin", "moderator", "editor", "reviewer", "contributor", "reader"];
export const topRole = (roles: string[]) => ORDER.find((r) => roles.includes(r)) ?? "reader";

/** Workspace chrome. Navigation is built from the signed-in user’s permissions — the API enforces them too. */
export function Shell({ children }: { children: React.ReactNode }) {
  const { me, loading, can, signOut } = useSession();
  const pathname = usePathname() ?? "/";
  const [menu, setMenu] = useState(false);
  const [nav, setNav] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const stats = useApiStats(can("stats.view"));

  useEffect(() => { setMenu(false); setNav(false); }, [pathname]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(false); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && (setMenu(false), setNav(false));
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, []);

  if (loading || !me) return <div className="boot" aria-busy="true"><span className="spinner" /> Loading your workspace…</div>;

  const groups: { section: string; items: NavItem[] }[] = [
    { section: "Workspace", items: [
      { href: "/dashboard", label: "Dashboard", icon: <I.Home /> },
      { href: "/submissions", label: "My submissions", icon: <I.File />, perm: "submission.own" },
      { href: "/submissions/new", label: "New submission", icon: <I.Pen />, perm: "submission.create" },
      { href: "/reviews", label: "My reviews", icon: <I.Award />, perm: "review.perform" },
    ] },
    { section: "Editorial", items: [
      { href: "/editor", label: "Pipeline", icon: <I.Columns />, perm: "pipeline.view", badge: stats?.submitted },
      { href: "/approvals", label: "Final approval", icon: <I.Send />, perm: "pipeline.approve", badge: stats?.awaiting },
      { href: "/atlas", label: "Atlas flashpoints", icon: <I.Globe size={18} />, perm: "atlas.edit" },
      { href: CMS_URL, label: "Open the CMS", icon: <I.Pen />, perm: "cms.access" },
    ] },
    { section: "Moderation", items: [
      { href: "/moderation/posts", label: "Content", icon: <I.Book />, perm: "posts.edit", badge: stats?.hidden },
      { href: "/moderation/reports", label: "Reports", icon: <I.Shield />, perm: "reports.handle", badge: stats?.openReports },
      { href: "/moderation/applications", label: "Applications", icon: <I.Inbox />, perm: "applications.review", badge: stats?.pendingApps },
    ] },
    { section: "Administration", items: [
      { href: "/admin/users", label: "Users & roles", icon: <I.Users />, perm: "users.view" },
      { href: "/admin/audit", label: "Audit log", icon: <I.Clock />, perm: "audit.view" },
    ] },
    { section: "Account", items: [
      { href: "/account", label: "Account & security", icon: <I.Settings /> },
      ...(!me.roles.some((r) => ["editor", "moderator", "admin", "super_admin"].includes(r)) && (!me.roles.includes("contributor") || !me.roles.includes("reviewer")) ? [{ href: "/apply", label: "Apply for a role", icon: <I.Plus /> }] : []),
    ] },
  ].map((g) => ({ ...g, items: g.items.filter((i) => !i.perm || can(i.perm)) })).filter((g) => g.items.length);

  const all = groups.flatMap((g) => g.items.map((i) => i.href));
  const best = all.filter((h) => pathname === h || pathname.startsWith(h + "/")).sort((a, b) => b.length - a.length)[0];
  const role = topRole(me.roles);

  return (
    <div className="shell" data-nav-open={nav}>
      <aside className="sidebar" aria-label="Portal navigation">
        <Link href="/dashboard" className="side-brand">
          <span className="side-seal"><Image src="/psf-emblem-64.png" alt="" width={64} height={64} /></span>
          <span><strong>PSF Portal</strong><span>{ROLE_LABEL[role]} workspace</span></span>
        </Link>
        <nav>
          {groups.map((g) => (
            <div key={g.section} className="side-group">
              <p className="side-section">{g.section}</p>
              <ul role="list">
                {g.items.map((it) => (
                  <li key={it.href}>
                    {it.href.startsWith("http") ? (
                      <a href={it.href} className="side-link" target="_blank" rel="noopener">{it.icon}<span>{it.label}</span><I.External size={13} /></a>
                    ) : (
                      <Link href={it.href} className="side-link" aria-current={best === it.href ? "page" : undefined}>
                        {it.icon}<span>{it.label}</span>{!!it.badge && <em>{it.badge}</em>}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="side-foot">
          <a href={SITE_URL} className="side-link" target="_blank" rel="noopener"><I.Globe /> <span>View public site</span> <I.External size={14} /></a>
          {!me.mfaEnabled && me.roles.some((r) => ["editor", "moderator", "admin", "super_admin"].includes(r)) && (
            <Link href="/account#security" className="side-warn"><I.Shield size={16} /> <span>Turn on two-factor sign-in</span></Link>
          )}
        </div>
      </aside>
      <div className="side-scrim" onClick={() => setNav(false)} />

      <div className="main">
        <header className="topbar">
          <button type="button" className="icon-btn nav-toggle" onClick={() => setNav(true)} aria-label="Open navigation"><I.Columns /></button>
          <div className="top-title">{!me.emailVerified && <Link href="/account" className="verify-banner">Confirm your email address to unlock submissions →</Link>}</div>
          <div className="top-actions">
            <div className="pop" ref={menuRef}>
              <button type="button" className="me" aria-expanded={menu} onClick={() => setMenu((v) => !v)}>
                <Avatar initials={initials(me.name)} tone={role === "reviewer" ? "gold" : ["admin", "super_admin"].includes(role) ? "navy" : undefined} />
                <span className="me-text"><strong>{me.name}</strong><span>{ROLE_LABEL[role]}</span></span>
              </button>
              <div className="pop-panel narrow" data-open={menu}>
                <p className="pop-title">{me.name}</p>
                <p className="pop-sub">{me.email}</p>
                <p className="pop-roles">{me.roles.filter((r) => r !== "reader").map((r) => <span key={r} className="badge tone-navy">{ROLE_LABEL[r]}</span>)}</p>
                <ul role="list">
                  <li><Link href="/account"><I.Settings size={16} /> <span>Account & security</span></Link></li>
                  <li><button type="button" onClick={signOut}><I.Logout size={16} /> <span>Sign out</span></button></li>
                </ul>
              </div>
            </div>
          </div>
        </header>
        <main id="main" className="content">{children}</main>
      </div>
    </div>
  );
}
