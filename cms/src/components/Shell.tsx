"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { initials, PORTAL_URL, SITE_URL } from "@/lib/api";
import { useSession } from "@/lib/session";
import { I } from "./Icons";
import { Avatar } from "./ui";

type NavItem = { href: string; label: string; icon: React.ReactNode; perm?: string; external?: boolean };
const ROLE_LABEL: Record<string, string> = { super_admin: "Super admin", admin: "Admin", moderator: "Moderator", editor: "Editor" };
const ORDER = ["super_admin", "admin", "moderator", "editor"];

/** CMS chrome. Only staff with `cms.access` get past the gate; the API enforces every permission again. */
export function Shell({ children }: { children: React.ReactNode }) {
  const { me, loading, can, signOut } = useSession();
  const pathname = usePathname() ?? "/";
  const [menu, setMenu] = useState(false);
  const [nav, setNav] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setMenu(false); setNav(false); }, [pathname]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  if (loading || !me) return <div className="boot" aria-busy="true"><span className="spinner" /> Loading the CMS…</div>;
  if (!can("cms.access")) {
    return (
      <div className="boot no-access">
        <h1>No CMS access</h1>
        <p>The CMS is for PSF editors and staff. Your account ({me.email}) doesn’t have access.</p>
        <p><a className="btn btn-primary" href={PORTAL_URL}>Go to the Portal</a> <button className="btn btn-ghost" onClick={signOut}>Sign out</button></p>
      </div>
    );
  }

  const groups: { section: string; items: NavItem[] }[] = [
    { section: "Content", items: [
      { href: "/dashboard", label: "Dashboard", icon: <I.Home /> },
      { href: "/articles", label: "Articles", icon: <I.File /> },
      { href: "/articles/new", label: "New article", icon: <I.Pen />, perm: "posts.create" },
      { href: "/media", label: "Media library", icon: <I.Image /> },
    ] },
    { section: "In the Portal", items: [
      { href: `${PORTAL_URL}/editor`, label: "Submissions pipeline", icon: <I.Columns />, perm: "pipeline.view", external: true },
      { href: `${PORTAL_URL}/moderation/reports`, label: "Reports", icon: <I.Shield />, perm: "reports.handle", external: true },
      { href: `${PORTAL_URL}/atlas`, label: "Atlas flashpoints", icon: <I.Globe size={18} />, perm: "atlas.edit", external: true },
      { href: `${PORTAL_URL}/admin/users`, label: "Users & roles", icon: <I.Users />, perm: "users.view", external: true },
    ] },
  ].map((g) => ({ ...g, items: g.items.filter((i) => !i.perm || can(i.perm)) })).filter((g) => g.items.length);
  const best = groups.flatMap((g) => g.items).filter((i) => !i.external && (pathname === i.href || pathname.startsWith(i.href + "/"))).sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const role = ORDER.find((r) => me.roles.includes(r)) ?? "editor";

  return (
    <div className="shell" data-nav-open={nav}>
      <aside className="sidebar" aria-label="CMS navigation">
        <Link href="/dashboard" className="side-brand">
          <span className="side-seal"><Image src="/psf-emblem-64.png" alt="" width={64} height={64} /></span>
          <span><strong>PSF CMS</strong><span>{ROLE_LABEL[role]}</span></span>
        </Link>
        <nav>
          {groups.map((g) => (
            <div key={g.section} className="side-group">
              <p className="side-section">{g.section}</p>
              <ul role="list">
                {g.items.map((it) => (
                  <li key={it.href}>
                    {it.external
                      ? <a href={it.href} className="side-link" target="_blank" rel="noopener">{it.icon}<span>{it.label}</span><I.External size={13} /></a>
                      : <Link href={it.href} className="side-link" aria-current={best === it.href ? "page" : undefined}>{it.icon}<span>{it.label}</span></Link>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="side-foot">
          <a href={SITE_URL} className="side-link" target="_blank" rel="noopener"><I.Globe /> <span>View public site</span> <I.External size={14} /></a>
          {!me.mfaEnabled && <a href={`${PORTAL_URL}/account#security`} className="side-warn"><I.Shield size={16} /> <span>Turn on two-factor sign-in</span></a>}
        </div>
      </aside>
      <div className="side-scrim" onClick={() => setNav(false)} />
      <div className="main">
        <header className="topbar">
          <button type="button" className="icon-btn nav-toggle" onClick={() => setNav(true)} aria-label="Open navigation"><I.Columns /></button>
          <div className="top-title" />
          <div className="top-actions">
            <div className="pop" ref={menuRef}>
              <button type="button" className="me" aria-expanded={menu} onClick={() => setMenu((v) => !v)}>
                <Avatar initials={initials(me.name)} tone="navy" />
                <span className="me-text"><strong>{me.name}</strong><span>{ROLE_LABEL[role]}</span></span>
              </button>
              <div className="pop-panel narrow" data-open={menu}>
                <p className="pop-title">{me.name}</p>
                <p className="pop-sub">{me.email}</p>
                <ul role="list">
                  <li><a href={`${PORTAL_URL}/account`}><I.Settings size={16} /> <span>Account & security</span></a></li>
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
