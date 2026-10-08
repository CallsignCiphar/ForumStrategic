"use client";

import Link from "next/link";
import { useState } from "react";
import { ErrorNote, Loading, StatusBadge } from "@/components/kit";
import { Avatar, Card, PageHeader } from "@/components/ui";
import { ago, initials } from "@/lib/api";
import { useApi } from "@/lib/session";

type U = { id: string; email: string; name: string; status: string; roles: string[]; emailVerifiedAt: string | null; mfaEnabled: boolean; lastLoginAt: string | null; createdAt: string; lockedUntil: string | null };
const ROLES = ["", "reader", "contributor", "reviewer", "editor", "moderator", "admin", "super_admin"];

export default function Users() {
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const { data, error, loading } = useApi<{ users: U[] }>(`/admin/users?q=${encodeURIComponent(q)}&role=${role}&status=${status}`);
  return (
    <>
      <PageHeader eyebrow="Administration" title="Users & roles" sub="Every account. Open one to change roles, suspend, ban or sign it out everywhere." />
      <div className="toolbar">
        <input type="search" placeholder="Search name or email…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Role">{ROLES.map((r) => <option key={r} value={r}>{r ? r.replace("_", " ") : "All roles"}</option>)}</select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status"><option value="">Any status</option><option value="active">Active</option><option value="suspended">Suspended</option><option value="banned">Banned</option></select>
      </div>
      <ErrorNote error={error} />
      <Card pad={false}>
        {loading && !data ? <div className="card-body"><Loading /></div> : (
          <table className="table">
            <thead><tr><th>Account</th><th>Roles</th><th>Status</th><th>Security</th><th>Last sign-in</th></tr></thead>
            <tbody>{data?.users.map((u) => (
              <tr key={u.id}>
                <td><Link href={`/admin/users/${u.id}`} className="user-cell"><Avatar initials={initials(u.name)} size="sm" /><span><strong>{u.name}</strong><span>{u.email}</span></span></Link></td>
                <td className="small">{u.roles.filter((r) => r !== "reader").map((r) => r.replace("_", " ")).join(", ") || "reader"}</td>
                <td><StatusBadge status={u.status} />{u.lockedUntil && new Date(u.lockedUntil) > new Date() && <span className="badge tone-red" style={{ marginLeft: 4 }}>Locked</span>}</td>
                <td className="small">{u.emailVerifiedAt ? "✓ email" : "• unverified"} · {u.mfaEnabled ? "✓ 2FA" : "no 2FA"}</td>
                <td className="small">{ago(u.lastLoginAt)}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </Card>
    </>
  );
}
