"use client";
/* The prototype's "Assigned users" card. Every change still goes through the reviewed role dialog for that account. */
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UserPlus, X } from "lucide-react";
import { accountApi } from "@/lib/auth-client";
import { accountRank } from "@/lib/roles";
import { toast } from "@/components/proto/toast";
import { TextInput, Field } from "@/components/form";
import { Card } from "../WorkspaceKit";
import { UserAvatar } from "../UserAvatar";
import { WorkspaceDialog } from "../WorkspaceDialog";
import { UserRolesDialog } from "../UserRolesEditor";

export type RoleMember = { id: string; name: string; email: string; photoUrl?: string | null; roles: string[]; platformRoles: { id: string; rank: number }[]; displayStatus: string };
type Props = { role: { id: string; key: string; name: string; userCount: number }; members: RoleMember[]; actor: { id: string; rank: number }; canAssign: boolean; canView: boolean };
type Change = { member: RoleMember; action: "add" | "remove"; trigger: HTMLElement | null };

export function RoleMembers({ role, members, actor, canAssign, canView }: Props) {
  const router = useRouter();
  const [search, setSearch] = useState<HTMLElement | null>(null), [change, setChange] = useState<Change | null>(null);
  const holds = (m: RoleMember) => m.roles.includes(role.key) || m.platformRoles.some((r) => r.id === role.id);
  const manageable = (m: RoleMember) => canAssign && m.id !== actor.id && accountRank(m) < actor.rank && !["deleted", "banned", "invite_revoked"].includes(m.displayStatus);
  const person = (m: RoleMember) => <span className="flex min-w-0 items-center gap-3"><UserAvatar name={m.name} url={m.photoUrl} /><span className="min-w-0"><Link prefetch={false} href={"/admin/users/" + m.id} className="block truncate text-[14.5px] font-semibold text-ink-900 no-underline hover:text-brand-800">{m.name}</Link><span className="block truncate text-[13px] text-ink-500">{m.email}</span></span></span>;
  return (
    <>
      <Card title="Assigned users" action={canAssign ? <button type="button" className="inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-sm font-semibold text-brand-700" onClick={(e) => setSearch(e.currentTarget)}><UserPlus className="size-4" aria-hidden />Assign</button> : undefined}>
        {!canView ? <p className="m-0 text-[14px] text-ink-500">{role.userCount} {role.userCount === 1 ? "account holds" : "accounts hold"} this role.</p>
          : members.length ? <ul role="list" className="m-0 list-none space-y-3 p-0">{members.map((m) => <li key={m.id} className="flex items-center gap-2"><span className="min-w-0 flex-1">{person(m)}</span>{manageable(m) && <button type="button" aria-label={"Remove " + m.name} className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg border-0 bg-transparent hover:bg-canvas" onClick={(e) => setChange({ member: m, action: "remove", trigger: e.currentTarget })}><X className="size-4" aria-hidden /></button>}</li>)}</ul>
          : <p className="m-0 text-[14px] text-ink-500">Nobody has this role yet.</p>}
        {canView && role.userCount > members.length && <Link prefetch={false} href={"/admin/users?role=" + encodeURIComponent(role.key)} className="mt-3 inline-block text-sm font-semibold text-brand-700">View all {role.userCount} users</Link>}
      </Card>
      {search && <AssignDialog trigger={search} roleName={role.name} holds={holds} manageable={manageable} person={person} onClose={() => setSearch(null)} onPick={(member) => { const trigger = search; setSearch(null); setChange({ member, action: "add", trigger }); }} />}
      {change && <UserRolesDialog id={change.member.id} name={change.member.name} trigger={change.trigger} preset={{ roleId: role.id, key: role.key, action: change.action }} onClose={() => setChange(null)} onSaved={() => { toast("Roles updated for " + change.member.name + ". They must sign in again."); setChange(null); router.refresh(); }} />}
    </>
  );
}

function AssignDialog({ trigger, roleName, holds, manageable, person, onClose, onPick }: { trigger: HTMLElement; roleName: string; holds: (m: RoleMember) => boolean; manageable: (m: RoleMember) => boolean; person: (m: RoleMember) => React.ReactNode; onClose: () => void; onPick: (m: RoleMember) => void }) {
  const [q, setQ] = useState(""), [results, setResults] = useState<RoleMember[] | null>(null), [error, setError] = useState("");
  const term = q.trim();
  useEffect(() => {
    setError("");
    if (term.length < 2) { setResults(null); return; }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      accountApi<{ users: RoleMember[] }>("/admin/users?" + new URLSearchParams({ q: term, pageSize: "25" }), "GET", undefined, controller.signal)
        .then((data) => setResults(data.users))
        .catch((cause: Error) => { if (!controller.signal.aborted) setError(cause.message); });
    }, 300);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [term]);
  return (
    <WorkspaceDialog title={"Assign " + roleName} trigger={trigger} onClose={onClose} className="confirmation-dialog">
      <div className="workspace-modal-form">
        <div className="workspace-modal-body space-y-4">
          <Field label="Search staff" htmlFor="role-assign-search" hint="Type at least two characters of a name or email."><TextInput id="role-assign-search" type="search" value={q} maxLength={100} placeholder="Name or email" onChange={(e) => setQ(e.target.value)} /></Field>
          {error && <p role="alert" className="auth-error">{error}</p>}
          <div aria-live="polite">
            {term.length >= 2 && !results && !error && <p className="m-0 text-ink-500">Searching…</p>}
            {results && !results.length && <p className="m-0 text-ink-500">No accounts match this search.</p>}
            {!!results?.length && <ul role="list" className="m-0 list-none space-y-2 p-0">{results.map((m) => <li key={m.id} className="flex items-center gap-2"><span className="min-w-0 flex-1">{person(m)}</span>{holds(m) ? <span className="text-[13px] text-ink-500">Assigned</span> : manageable(m) ? <button type="button" className="btn btn-outline" aria-label={"Assign " + m.name} onClick={() => onPick(m)}>Assign</button> : <span className="text-[13px] text-ink-500">Not manageable</span>}</li>)}</ul>}
          </div>
        </div>
        <footer className="workspace-modal-actions"><button type="button" data-dialog-cancel className="btn btn-outline" onClick={onClose}>Cancel</button></footer>
      </div>
    </WorkspaceDialog>
  );
}
