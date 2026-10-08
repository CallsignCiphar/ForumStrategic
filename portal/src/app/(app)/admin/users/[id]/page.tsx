"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ActionDialog, ErrorNote, Loading, StatusBadge } from "@/components/kit";
import { useToast } from "@/components/Toast";
import { Avatar, Card, PageHeader } from "@/components/ui";
import { api, fmtDate, fmtDateTime, initials } from "@/lib/api";
import { useApi, useSession } from "@/lib/session";

type Detail = {
  user: { id: string; email: string; name: string; status: string; statusReason: string | null; suspendedUntil: string | null; emailVerifiedAt: string | null; mfaEnabled: boolean; lastLoginAt: string | null; createdAt: string; failedLogins: number; lockedUntil: string | null; roles: string[] };
  profile: { title: string | null; affiliation: string | null } | null;
  sessions: { id: string; lastSeenAt: string; ip: string | null; userAgent: string | null }[];
  submissions: { id: string; code: string; title: string; status: string }[];
  history: { id: number; action: string; actorEmail: string | null; createdAt: string; after: unknown }[];
};
const RANK: Record<string, number> = { reader: 0, contributor: 1, reviewer: 1, editor: 2, moderator: 3, admin: 4, super_admin: 5 };
const GRANTABLE = ["contributor", "reviewer", "editor", "moderator", "admin"];

export default function UserDetail() {
  const { id } = useParams<{ id: string }>();
  const { me, can } = useSession();
  const router = useRouter();
  const toast = useToast();
  const { data, error, reload } = useApi<Detail>(`/admin/users/${id}`);
  const [dlg, setDlg] = useState<null | "suspend" | "ban" | "activate" | "signout" | "delete">(null);
  const [days, setDays] = useState(7);
  const [err, setErr] = useState<string | null>(null);
  if (error) return <ErrorNote error={error} />;
  if (!data || !me) return <Loading />;
  const u = data.user;
  const myRank = Math.max(...me.roles.map((r) => RANK[r] ?? 0));
  const theirRank = Math.max(...u.roles.map((r) => RANK[r] ?? 0));
  const outranks = myRank > theirRank && u.id !== me.id;
  const canGrant = (r: string) => outranks && (me.roles.includes("super_admin") || (me.roles.includes("admin") && RANK[r] <= RANK.moderator));

  const toggleRole = async (role: string, grant: boolean) => {
    setErr(null);
    try { await api(`/admin/users/${u.id}/roles`, { body: { role, grant } }); await reload(); toast(grant ? `Granted ${role}` : `Removed ${role}`, "They’ve been signed out so the change applies."); }
    catch (e) { setErr((e as Error).message); }
  };

  return (
    <>
      <PageHeader eyebrow="Account" title={u.name} sub={u.email} back={{ href: "/admin/users", label: "Users" }} actions={<StatusBadge status={u.status} />} />
      <ErrorNote error={err} />
      {!outranks && <p className="alert alert-info" style={{ marginBottom: 16 }}>{u.id === me.id ? "This is your account — manage it from Account & security." : "This account is ranked at or above yours, so you can view it but not change it."}</p>}
      <div className="grid-main">
        <div className="stack">
          <Card title="Roles">
            <div className="actions-inline">
              {GRANTABLE.map((r) => {
                const has = u.roles.includes(r);
                return <button key={r} className={`btn btn-sm ${has ? "btn-primary" : "btn-ghost"}`} disabled={!can("users.roles") || !canGrant(r)} onClick={() => toggleRole(r, !has)} aria-pressed={has} style={{ textTransform: "capitalize" }}>{has ? "✓ " : "+ "}{r}</button>;
              })}
            </div>
            <p className="small muted" style={{ marginTop: 10 }}>Admins manage roles up to moderator; super admins manage admins. Super admin is granted only from the server command line.</p>
          </Card>
          <Card title="Account controls">
            <div className="actions-inline">
              {u.status !== "active" && <button className="btn btn-primary" disabled={!outranks} onClick={() => setDlg("activate")}>Reactivate</button>}
              {u.status === "active" && <button className="btn btn-warn" disabled={!outranks || !can("users.suspend")} onClick={() => setDlg("suspend")}>Suspend</button>}
              {u.status !== "banned" && <button className="btn btn-danger" disabled={!outranks || !can("users.ban")} onClick={() => setDlg("ban")}>Ban</button>}
              <button className="btn btn-ghost" disabled={!outranks || !can("users.sessions")} onClick={() => setDlg("signout")}>Sign out everywhere</button>
              {can("users.delete") && <button className="btn btn-text" style={{ color: "var(--red)" }} disabled={!outranks} onClick={() => setDlg("delete")}>Delete account</button>}
            </div>
            {u.statusReason && <p className="small" style={{ marginTop: 12 }}><strong>Reason:</strong> {u.statusReason}{u.suspendedUntil ? ` (until ${fmtDate(u.suspendedUntil)})` : ""}</p>}
          </Card>
          <Card title="Activity (audit log)">
            <ul role="list" className="feed">
              {data.history.map((h) => <li key={h.id}><span><strong className="mono">{h.action}</strong><br /><span className="small muted">{h.actorEmail ?? "system"} · {fmtDateTime(h.createdAt)}</span></span></li>)}
              {!data.history.length && <li className="muted">No activity recorded.</li>}
            </ul>
          </Card>
        </div>
        <div className="stack">
          <Card>
            <div className="user-cell" style={{ marginBottom: 14 }}><Avatar initials={initials(u.name)} size="lg" /><span><strong>{u.name}</strong><span>{data.profile?.title ?? ""}{data.profile?.affiliation ? ` · ${data.profile.affiliation}` : ""}</span></span></div>
            <dl className="kv">
              <dt>Joined</dt><dd>{fmtDate(u.createdAt)}</dd>
              <dt>Last sign-in</dt><dd>{fmtDateTime(u.lastLoginAt)}</dd>
              <dt>Email</dt><dd>{u.emailVerifiedAt ? "Confirmed" : "Not confirmed"}</dd>
              <dt>Two-factor</dt><dd>{u.mfaEnabled ? "On" : "Off"}</dd>
              <dt>Failed sign-ins</dt><dd>{u.failedLogins}{u.lockedUntil && new Date(u.lockedUntil) > new Date() ? ` · locked until ${fmtDateTime(u.lockedUntil)}` : ""}</dd>
            </dl>
          </Card>
          <Card title={`Active sessions (${data.sessions.length})`}>
            <ul role="list" className="feed">{data.sessions.map((s) => <li key={s.id}><span className="small">{s.ip} · {fmtDateTime(s.lastSeenAt)}</span></li>)}</ul>
          </Card>
          {data.submissions.length > 0 && (
            <Card title="Submissions">
              <ul role="list" className="feed">{data.submissions.map((s) => <li key={s.id}><Link href={`/editor/${s.id}`}><span>{s.title}<br /><span className="small muted mono">{s.code}</span></span><StatusBadge status={s.status} /></Link></li>)}</ul>
            </Card>
          )}
        </div>
      </div>

      {dlg === "suspend" && <ActionDialog title={`Suspend ${u.name}?`} text="They’re signed out everywhere and can’t sign in until the suspension ends or you reactivate them. They receive an email with your reason." confirm="Suspend" tone="warn" needNote onClose={() => setDlg(null)}
        onConfirm={async (reason) => { await api(`/admin/users/${u.id}/status`, { body: { status: "suspended", reason, days } }); await reload(); toast("Suspended"); }}>
        <label className="field-label">Length<select value={days} onChange={(e) => setDays(Number(e.target.value))}>{[1, 3, 7, 14, 30, 90].map((d) => <option key={d} value={d}>{d} days</option>)}</select></label>
      </ActionDialog>}
      {dlg === "ban" && <ActionDialog title={`Ban ${u.name}?`} text="Permanent until an admin reactivates the account. Signed out everywhere." confirm="Ban account" tone="danger" needNote onClose={() => setDlg(null)} onConfirm={async (reason) => { await api(`/admin/users/${u.id}/status`, { body: { status: "banned", reason } }); await reload(); toast("Banned"); }} />}
      {dlg === "activate" && <ActionDialog title="Reactivate this account?" confirm="Reactivate" needNote="optional" onClose={() => setDlg(null)} onConfirm={async (reason) => { await api(`/admin/users/${u.id}/status`, { body: { status: "active", reason: reason || undefined } }); await reload(); toast("Reactivated"); }} />}
      {dlg === "signout" && <ActionDialog title="Sign out on every device?" text="Use this if the account may be compromised." confirm="Sign out everywhere" tone="warn" onClose={() => setDlg(null)} onConfirm={async () => { await api(`/admin/users/${u.id}/sessions`, { body: {} }); await reload(); toast("Signed out everywhere"); }} />}
      {dlg === "delete" && <ActionDialog title={`Delete ${u.name}’s account?`} text="Personal data is erased. If they authored submissions, the account is anonymised instead so the editorial record stays intact. This cannot be undone." confirm="Delete permanently" tone="danger" onClose={() => setDlg(null)} onConfirm={async () => { await api(`/admin/users/${u.id}`, { method: "DELETE" }); toast("Account deleted"); router.push("/admin/users"); }} />}
    </>
  );
}
